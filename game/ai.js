// Emberfall Tactics — enemy AI. Each foe scores every reachable tile ×
// target combination: expected damage, kill bonus, focus-fire on the
// wounded, preference for cover/high ground, healer retreat, taunt and
// stealth rules, boss phase behaviour and summoners. Every enemy also
// has a named active skill (ENEMY_SKILLS) it casts when the skill
// scores better than a plain attack, and an intent preview the player
// can read before ending the turn.
'use strict';

/* Score one enemy skill from a probe position. Returns an action or
   null. Damage skills value every hero caught in the area; buffs are
   cast when unshielded and heroes are near; heals mend allies.      */
function aiSkillAction(battle, unit, probe, heroes) {
  let best = null;
  for (const s of unit.skills || []) {
    if ((unit.cooldowns[s.id] || 0) > 0) continue;
    if (s.kind === 'buff') {
      const near = heroes.some(h => manhattan(probe, h) <= 4);
      if (!near || (unit.statuses.shield && unit.statuses.shield.amount > 0)) continue;
      const score = 26 + (unit.hp < unit.maxHp * 0.6 ? 14 : 0);
      if (!best || score > best.score)
        best = { type:'skill', skill:s, at:{ x:probe.x, y:probe.y }, score };
      continue;
    }
    if (s.kind === 'heal') {
      const wounded = aliveUnits(battle, 'enemy')
        .filter(u => u !== unit && u.hp < u.maxHp * 0.7 && manhattan(u, probe) <= s.range)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!wounded) continue;
      const score = 34 + (1 - wounded.hp / wounded.maxHp) * 30;
      if (!best || score > best.score)
        best = { type:'skill', skill:s, target:wounded, at:{ x:wounded.x, y:wounded.y }, score };
      continue;
    }
    // damage skills: try anchoring on each hero in range
    for (const target of heroes) {
      const dist = manhattan(probe, target);
      if (dist < 1 || dist > s.range) continue;
      if (dist > 1 && target.statuses.stealth) continue;
      const tiles = skillTiles(battle, probe, s, target.x, target.y);
      const caught = heroes.filter(h => tiles.some(t => t.x === h.x && t.y === h.y));
      if (!caught.length) continue;
      let score = 0;
      for (const h of caught) {
        const f = forecast(battle, probe, h, s);
        score += f.hit * f.dmg * 1.15;
        if (f.dmg >= h.hp) score += 55;
        score += (1 - h.hp / h.maxHp) * 18;
        if (h.kind === 'npc') score += 42;              // hunt the escort
        if (s.status) score += 7;                        // status riders matter
      }
      if (caught.length > 1) score += (caught.length - 1) * 16;   // AoE value
      if (!best || score > best.score)
        best = { type:'skill', skill:s, target, at:{ x:target.x, y:target.y }, score };
    }
  }
  return best;
}

/* Intent preview: what this enemy will most likely do next, judged
   from its current tile (no RNG, so the preview is stable). The icon
   is drawn above the enemy; the side panel spells it out.           */
function computeIntent(battle, unit) {
  const heroes = aliveUnits(battle, 'player');
  if (!heroes.length || !unit.alive) return null;
  if (unit.statuses.stun) return { icon:'✦', kind:'stun',
    text:{en:'Stunned — will skip its turn',zh:'眩晕——将跳过行动'} };
  if (unit.healer) {
    const wounded = aliveUnits(battle, 'enemy')
      .filter(u => u !== unit && u.hp < u.maxHp * 0.65 && manhattan(u, unit) <= 3)[0];
    if (wounded) return { icon:'✚', kind:'heal', target:wounded,
      text:{en:'Will heal ' + wounded.name.en, zh:'将治疗' + wounded.name.zh} };
  }
  if (unit.summoner && (battle.turn + 1) % 3 === 0)
    return { icon:'☠', kind:'summon', text:{en:'Will raise a skeleton',zh:'将召唤骷髅兵'} };
  const skill = aiSkillAction(battle, unit, unit, heroes);
  const inRange = heroes.filter(h => manhattan(unit, h) >= 1
    && manhattan(unit, h) <= attackRangeOf(battle, unit));
  // preview the skill when it would beat (or nearly match) a plain
  // attack from here — the same comparison aiChooseAction makes
  let basicScore = 0;
  for (const h of inRange) {
    const f = forecast(battle, unit, h, null);
    let sc = f.hit * f.dmg + (f.dmg >= h.hp ? 60 : 0) + (1 - h.hp / h.maxHp) * 22;
    if (h.kind === 'npc') sc += 42;
    basicScore = Math.max(basicScore, sc);
  }
  if (skill && skill.score >= basicScore * 0.85) {
    const tgt = skill.target;
    return { icon: skill.skill.icon, kind:'skill', skill: skill.skill, target: tgt,
      text:{ en:'Will cast ' + skill.skill.name.en + (tgt ? ' on ' + tgt.name.en : ''),
             zh:'将对' + (tgt ? tgt.name.zh : '自己') + '释放「' + skill.skill.name.zh + '」' } };
  }
  if (inRange.length) {
    const npc = inRange.find(h => h.kind === 'npc');
    const target = npc || inRange.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    return { icon:'⚔', kind:'attack', target,
      text:{en:'Will attack ' + target.name.en, zh:'将攻击' + target.name.zh} };
  }
  const npc = heroes.find(h => h.kind === 'npc');
  const nearest = heroes.slice().sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
  const quarry = npc && battle.objective === 'escort' ? npc : nearest;
  return { icon:'➤', kind:'advance', target: quarry,
    text:{en:'Advancing on ' + quarry.name.en, zh:'正在逼近' + quarry.name.zh} };
}
function refreshIntents(battle) {
  for (const u of battle.units)
    if (u.side === 'enemy') u.intent = u.alive ? computeIntent(battle, u) : null;
}

function aiChooseAction(battle, unit) {
  const heroes = aliveUnits(battle, 'player');
  if (!heroes.length) return null;
  const aggression = battle.difficulty === 'hard' ? 1.25 : battle.difficulty === 'easy' ? 0.75 : 1;

  // healers mend the most wounded ally in range first
  if (unit.healer) {
    const wounded = aliveUnits(battle, 'enemy')
      .filter(u => u !== unit && u.hp < u.maxHp * 0.65 && manhattan(u, unit) <= 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) return { type:'heal', target: wounded, amount: 14 };
  }
  // summoners raise skeletons on a cadence
  if (unit.summoner && battle.turn % 3 === 0) {
    const spot = [[1,0],[-1,0],[0,1],[0,-1]]
      .map(([dx,dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
      .find(p => tileAt(battle, p.x, p.y) && !unitAt(battle, p.x, p.y)
        && TERRAIN[tileAt(battle, p.x, p.y).terrain].cost < 90);
    if (spot) return { type:'summon', at: spot };
  }

  const range = movementRange(battle, unit);
  const taunter = heroes.find(h => h.statuses.taunt && manhattan(h, unit) <= 5);
  let best = null;

  for (const node of range.values()) {
    const terr = TERRAIN[battle.tiles[node.y][node.x].terrain];
    const tileScore = (terr.cover || 0) * 14 + terr.height * 5 - (terr.dps ? 9 : 0)
      + (terr.heal ? 4 : 0);
    // probe attacks from this tile without actually moving yet
    const probe = Object.assign({}, unit, { x: node.x, y: node.y });
    for (const target of heroes) {
      const dist = manhattan(probe, target);
      if (dist < 1 || dist > attackRangeOf(battle, probe)) continue;
      if (dist > 1 && target.statuses.stealth) continue;
      if (taunter && target !== taunter) continue;
      const f = forecast(battle, probe, target, null);
      let score = f.hit * f.dmg * aggression + tileScore;
      if (f.dmg >= target.hp) score += 60;                       // secure the kill
      score += (1 - target.hp / target.maxHp) * 22;              // focus the wounded
      if (target.classId === 'cleric' || target.classId === 'mage') score += 9;
      if (target.kind === 'summon') score -= 8;
      if (target.kind === 'npc') score += 42;                    // hunt the escort
      score -= node.cost * 0.4;
      if (battle.difficulty === 'easy') score += battle.rng() * 16;
      if (!best || score > best.score)
        best = { type:'attack', moveTo:{ x:node.x, y:node.y }, target, score };
    }
    // active skill from this tile, if it beats a plain attack
    const skillAction = aiSkillAction(battle, unit, probe, heroes);
    if (skillAction) {
      const score = skillAction.score * aggression + tileScore - node.cost * 0.4;
      if (!best || score > best.score)
        best = Object.assign({}, skillAction, { moveTo:{ x:node.x, y:node.y }, score });
    }
    // approach score when nothing is in range: close distance, keep cover
    if (!best || best.type === 'approach') {
      const npc = heroes.find(h => h.kind === 'npc');
      const nearest = npc && battle.objective === 'escort'
        ? manhattan(node, npc) * 0.75 + Math.min(...heroes.map(h => manhattan(node, h))) * 0.25
        : Math.min(...heroes.map(h => manhattan(node, h)));
      let score = -nearest * 6 + tileScore - node.cost * 0.3;
      // ranged units keep a standoff distance
      if (unit.rng >= 3 && nearest < 2) score -= 18;
      if (unit.healer && nearest < 3) score -= 14;               // healers fall back
      if (battle.objective === 'capture') {
        const obj = battle.tiles.flat().find(t => t.objective);
        if (obj) score -= manhattan(node, obj) * 1.5;
      }
      if (!best || score > best.score)
        best = { type:'approach', moveTo:{ x:node.x, y:node.y }, score };
    }
  }
  return best;
}

/* Boss phase tricks, checked at the start of the enemy phase. Returns
   a list of event descriptors for the UI layer to animate/log. */
function bossPhaseEvents(battle) {
  const events = [];
  for (const boss of aliveUnits(battle, 'enemy').filter(u => u.boss)) {
    const frac = boss.hp / boss.maxHp;
    if (boss.enemyId === 'boss_emberking') {
      if (frac < 0.66 && boss.phase === 0) {
        boss.phase = 1;
        events.push({ type:'bossPhase', boss, text:{en:'The Ember King calls down ember rain!',zh:'余烬之王召来余烬之雨！'} });
        for (const h of aliveUnits(battle, 'player')) {
          const r = dealDamage(battle, boss, h, 6);
          events.push({ type:'aoe', unit:h, dmg:r.dmg, died:r.died, fx:'fire' });
        }
      } else if (frac < 0.33 && boss.phase === 1) {
        boss.phase = 2;
        events.push({ type:'bossPhase', boss, text:{en:'The burning crown ignites — the King is enraged!',zh:'燃烧王冠点燃——国王狂怒了！'} });
        boss.atk += 4;
        placeEnemies(battle, ['darkknight','pyrofiend'], 1);
        events.push({ type:'reinforce', text:{en:'Royal guard reinforcements arrive!',zh:'王室卫队增援抵达！'} });
      }
    }
    if (boss.enemyId === 'boss_mother' && frac < 0.5 && boss.phase === 0) {
      boss.phase = 1;
      events.push({ type:'bossPhase', boss, text:{en:'The Hollow Mother screams — fear grips the front line!',zh:'空洞之母尖啸——恐惧攫住前排！'} });
      for (const h of aliveUnits(battle, 'player').filter(h => manhattan(h, boss) <= 4)) {
        applyStatus(h, 'fear', 2);
        events.push({ type:'status', unit:h, status:'fear' });
      }
    }
    if (boss.enemyId === 'boss_warden') {
      for (const h of aliveUnits(battle, 'player').filter(h => manhattan(h, boss) === 1)) {
        if (!h.statuses.freeze) {
          applyStatus(h, 'freeze', 1);
          events.push({ type:'status', unit:h, status:'freeze' });
        }
      }
    }
    if (boss.enemyId === 'boss_gorefang' && frac < 0.5 && boss.phase === 0) {
      boss.phase = 1;
      events.push({ type:'bossPhase', boss, text:{en:'Gorefang enrages! +4 attack, +1 movement.',zh:'血牙狂怒！攻击 +4，移动 +1。'} });
    }
  }
  return events;
}
