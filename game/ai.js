// Emberfall Tactics — enemy AI. Each foe scores every reachable tile ×
// target combination: expected damage, kill bonus, focus-fire on the
// wounded, preference for cover/high ground, healer retreat, taunt and
// stealth rules, boss phase behaviour and summoners.
'use strict';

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
      score -= node.cost * 0.4;
      if (battle.difficulty === 'easy') score += battle.rng() * 16;
      if (!best || score > best.score)
        best = { type:'attack', moveTo:{ x:node.x, y:node.y }, target, score };
    }
    // approach score when nothing is in range: close distance, keep cover
    if (!best || best.type === 'approach') {
      const nearest = Math.min(...heroes.map(h => manhattan(node, h)));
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
