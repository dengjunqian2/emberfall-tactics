// Emberfall Tactics — core engine: seeded RNG, map generation, movement
// (BFS over terrain costs), line-of-sight / cover / height rules, combat
// resolution, status effects and the battle state container.
'use strict';

const BOARD_W = 14, BOARD_H = 11, TILE = 58;

/* ---------- seeded RNG (mulberry32) ---------- */
function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const key = (x, y) => x + ',' + y;

/* ---------- map generation ----------
   Template + seeded scatter per chapter theme. Deployment rows on the
   left, enemy rows on the right, a guaranteed passable spine.        */
const THEME_TERRAIN = {
  plains: { base:'plain', scatter:[['forest',9],['hill',5],['ruins',3],['village',2],['mountain',2]], river:true, road:true },
  forest: { base:'plain', scatter:[['forest',20],['swamp',7],['ruins',4],['hill',3],['village',1]], river:true, road:false },
  snow:   { base:'snow',  scatter:[['forest',8],['mountain',6],['hill',5],['ice',8],['ruins',3],['village',1]], river:false, road:true },
  lava:   { base:'ember', scatter:[['lava',9],['mountain',5],['ruins',5],['wall',4],['hill',3]], river:false, road:true },
};
function generateMap(theme, seed) {
  const rng = makeRng(seed);
  const spec = THEME_TERRAIN[theme] || THEME_TERRAIN.plains;
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    const row = [];
    for (let x = 0; x < BOARD_W; x++) row.push({ x, y, terrain: spec.base, objective: false });
    tiles.push(row);
  }
  // river column with two bridges
  if (spec.river) {
    const rx = 6 + ((rng() * 2) | 0);
    const bridges = new Set();
    while (bridges.size < 2) bridges.add(1 + ((rng() * (BOARD_H - 2)) | 0));
    for (let y = 0; y < BOARD_H; y++)
      tiles[y][rx].terrain = bridges.has(y) ? 'bridge' : 'river';
  }
  // road spine across the middle
  if (spec.road) {
    const ry = 4 + ((rng() * 3) | 0);
    for (let x = 0; x < BOARD_W; x++)
      if (tiles[ry][x].terrain !== 'river' && tiles[ry][x].terrain !== 'bridge')
        tiles[ry][x].terrain = 'road';
  }
  // scatter themed terrain, keeping deployment columns clear
  for (const [tid, count] of spec.scatter) {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < 200) {
      const x = 2 + ((rng() * (BOARD_W - 4)) | 0);
      const y = (rng() * BOARD_H) | 0;
      const t = tiles[y][x];
      if (t.terrain === spec.base || t.terrain === 'road') { t.terrain = tid; placed++; }
    }
  }
  // one treasure chest somewhere mid-field
  for (let tries = 0; tries < 60; tries++) {
    const x = 4 + ((rng() * 6) | 0), y = (rng() * BOARD_H) | 0;
    if (TERRAIN[tiles[y][x].terrain].cost < 90) { tiles[y][x].terrain = 'chest'; break; }
  }
  // capture objective near centre-right
  const ox = 8 + ((rng() * 3) | 0), oy = 3 + ((rng() * 5) | 0);
  if (TERRAIN[tiles[oy][ox].terrain].cost >= 90) tiles[oy][ox].terrain = 'village';
  tiles[oy][ox].objective = true;
  return tiles;
}

/* ---------- units ---------- */
let unitSeq = 1;
function makeHero(classId, save, x, y) {
  const c = CLASS_BY_ID[classId];
  const prog = (save && save.heroes[classId]) || { level:1, xp:0, boons:{}, equip:{ weapon:null, armor:null, trinket:null } };
  const promo = promotionOf(classId, prog.promotion);
  const u = {
    uid: unitSeq++, side:'player', kind:'hero', classId, icon: promo ? promo.icon : c.icon, color:c.color,
    name:c.hero, className: promo ? promo.name : c.name, promotion: promo ? promo.id : null,
    x, y, level:prog.level,
    maxHp:c.hp, atk:c.atk, def:c.def, spd:c.spd, mov:c.mov, rng:c.rng, hit:c.hit, crit:c.crit,
    skills: promo ? c.skills.concat([promo.skill]) : c.skills, passive:c.passive, statuses:{}, cooldowns:{},
    moved:false, acted:false, alive:true, kills:0, damageDealt:0, facing:1,
  };
  if (promo) for (const [k, v] of Object.entries(promo.mods)) {
    if (k === 'hp') u.maxHp += v; else u[k] = (u[k] || 0) + v;
  }
  // level growth + chosen boons
  const lv = prog.level - 1;
  u.maxHp += lv * 4; u.atk += Math.floor(lv * 1.2); u.def += Math.floor(lv / 2);
  for (const [k, v] of Object.entries(prog.boons || {})) u[k] = (u[k] || 0) + v;
  // equipment
  u.equip = prog.equip || {};
  for (const slot of ['weapon','armor','trinket']) {
    const item = EQUIP_BY_ID[u.equip[slot]];
    if (!item) continue;
    for (const [k, v] of Object.entries(item.mods)) {
      if (k === 'hp') u.maxHp += v; else u[k] = (u[k] || 0) + v;
    }
  }
  u.hp = u.maxHp;
  return u;
}
function makeEnemy(enemyId, x, y, scale) {
  const e = ENEMY_BY_ID[enemyId];
  const s = scale || 1;
  const u = {
    uid: unitSeq++, side:'enemy', kind: e.boss ? 'boss' : 'enemy', enemyId,
    icon:e.icon, color:e.color, name:e.name, className:e.name, x, y, level: Math.max(1, Math.round(s * 3)),
    maxHp: Math.round(e.hp * s), atk: Math.round(e.atk * (0.9 + 0.1 * s)), def:e.def, spd:e.spd,
    mov:e.mov, rng:e.rng, hit:e.hit, crit:e.crit, xp:e.xp, gold:e.gold,
    undead:!!e.undead, flying:!!e.flying, summoner:!!e.summoner, healer:!!e.healer, regen:e.regen || 0,
    boss:!!e.boss, statuses:{}, cooldowns:{}, moved:false, acted:false, alive:true,
    skills: ENEMY_SKILLS[enemyId] || [], intent:null,
    kills:0, damageDealt:0, facing:-1, phase:0,
  };
  u.hp = u.maxHp;
  return u;
}
function makeGolem(owner, x, y) {
  return { uid: unitSeq++, side:'player', kind:'summon', classId:'golem', icon:'♟', color:'#8a7a5f',
    name:{en:'Clockwork Golem',zh:'发条傀儡'}, className:{en:'Summon',zh:'召唤物'}, x, y, level:owner.level,
    maxHp:34 + owner.level * 3, hp:34 + owner.level * 3, atk:11, def:5, spd:5, mov:4, rng:1,
    hit:0.85, crit:0.05, skills:[], statuses:{}, cooldowns:{}, moved:false, acted:false,
    alive:true, kills:0, damageDealt:0, facing:1 };
}

/* Escort NPC: player-controlled, cannot attack. Reach an exit tile to
   win the escort objective; if the NPC falls the battle is lost.     */
function makeNpc(spec, x, y) {
  return { uid: unitSeq++, side:'player', kind:'npc', classId:'npc',
    icon: spec.icon || '♪', color: spec.color || '#c9a13c',
    name: spec.name, className:{en:'Escort — move to the green exit',zh:'护送对象 — 移动到绿色出口'},
    x, y, level:1, maxHp: spec.hp || 32, hp: spec.hp || 32,
    atk:0, def:3, spd:6, mov:5, rng:0, hit:0, crit:0,
    skills:[], passive:{en:'Cannot attack. Enemies hunt the escort first — screen them with heroes.',zh:'无法攻击。敌人会优先猎杀护送对象——用英雄掩护。'},
    statuses:{}, cooldowns:{}, moved:false, acted:false, alive:true,
    kills:0, damageDealt:0, facing:1 };
}

/* ---------- battle state ---------- */
function createBattle(opts) {
  const tiles = generateMap(opts.theme, opts.seed);
  const battle = {
    mode: opts.mode, stageId: opts.stageId || null, theme: opts.theme, seed: opts.seed,
    title: opts.title, objective: opts.objective, holdTurns: opts.holdTurns || 0,
    weather: opts.weather || 'clear', difficulty: opts.difficulty || 'normal',
    tiles, units: [], turn: 1, phase: 'player', over: false, result: null,
    log: [], captureProgress: 0, wave: opts.wave || 0, reinforceTurn: opts.reinforce || 0,
    reinforced: false, stats: { kills:0, crits:0, backstabKill:false, heroesDown:0 },
    rng: makeRng(opts.seed * 7919 + 13),
  };
  // deploy heroes on the left two columns
  const spots = [];
  for (let y = 1; y < BOARD_H - 1; y++) { spots.push([1, y]); spots.push([0, y]); }
  opts.squad.forEach((classId, i) => {
    const [x, y] = spots[i * 2] || [1, 1 + i];
    battle.units.push(makeHero(classId, opts.save, x, y));
  });
  if (opts.objective === 'escort' && opts.escort) {
    // exit gate: three green tiles on the east edge, always passable
    battle.exitTiles = [];
    for (const ey of [4, 5, 6]) {
      const t = battle.tiles[ey][BOARD_W - 1];
      t.terrain = 'village'; t.objective = false; t.exit = true;
      battle.exitTiles.push({ x: BOARD_W - 1, y: ey });
    }
    // NPC starts behind the hero line on a free tile
    const npcSpot = [[0,5],[0,4],[0,6],[1,5],[0,3],[0,7]]
      .find(([x, y]) => !battle.units.some(u => u.x === x && u.y === y)) || [0, 5];
    const npc = makeNpc(opts.escort, npcSpot[0], npcSpot[1]);
    battle.units.push(npc);
    battle.escortUid = npc.uid;
  }
  placeEnemies(battle, opts.foes, opts.scale || 1);
  return battle;
}
function placeEnemies(battle, foeIds, scale) {
  const rng = makeRng(battle.seed + battle.turn * 31 + battle.units.length);
  const taken = new Set(battle.units.filter(u => u.alive).map(u => key(u.x, u.y)));
  for (const id of foeIds) {
    let placed = false;
    for (let tries = 0; tries < 120 && !placed; tries++) {
      const x = BOARD_W - 1 - ((rng() * 4) | 0);
      const y = (rng() * BOARD_H) | 0;
      const t = battle.tiles[y][x];
      if (taken.has(key(x, y))) continue;
      if (TERRAIN[t.terrain].cost >= 90 && !ENEMY_BY_ID[id].flying) continue;
      battle.units.push(makeEnemy(id, x, y, scale));
      taken.add(key(x, y)); placed = true;
    }
    if (!placed) battle.units.push(makeEnemy(id, BOARD_W - 1, 1, scale));
  }
}
const tileAt = (b, x, y) => (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) ? null : b.tiles[y][x];
const unitAt = (b, x, y) => b.units.find(u => u.alive && u.x === x && u.y === y) || null;
const aliveUnits = (b, side) => b.units.filter(u => u.alive && (!side || u.side === side));

/* ---------- movement: BFS over terrain costs ---------- */
function effectiveMov(u) {
  let m = u.mov;
  if (u.statuses.haste) m += 2;
  if (u.statuses.freeze) m = 0;
  if (u.boss && u.enemyId === 'boss_gorefang' && u.hp < u.maxHp / 2) m += 1;
  return Math.max(0, m);
}
function movementRange(battle, unit) {
  // returns Map key -> {x,y,cost,prev}
  const budget = effectiveMov(unit);
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  seen.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = tileAt(battle, nx, ny);
      if (!t) continue;
      let step = TERRAIN[t.terrain].cost;
      if (unit.flying) step = 1;
      if (step >= 90) continue;
      const occ = unitAt(battle, nx, ny);
      if (occ && occ.side !== unit.side) continue;          // cannot pass through foes
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        seen.set(k, node); queue.push(node);
      }
    }
  }
  // cannot stop on an occupied tile (except own start)
  for (const [k, node] of [...seen]) {
    const occ = unitAt(battle, node.x, node.y);
    if (occ && occ !== unit) seen.delete(k);
  }
  return seen;
}
function pathTo(rangeMap, x, y) {
  const path = [];
  let node = rangeMap.get(key(x, y));
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

/* ---------- combat math ---------- */
function coverOf(battle, defender, attacker) {
  const t = tileAt(battle, defender.x, defender.y);
  let cover = TERRAIN[t.terrain].cover || 0;
  // walls/ruins beside the defender also shelter it from that direction
  const dx = Math.sign(attacker.x - defender.x), dy = Math.sign(attacker.y - defender.y);
  const shieldTile = tileAt(battle, defender.x + dx, defender.y + dy);
  if (shieldTile && (shieldTile.terrain === 'wall' || shieldTile.terrain === 'ruins'))
    cover = Math.max(cover, 0.30);
  if (attacker.classId === 'mage') cover *= 0.5;               // pyromancer passive
  if (isBackstab(attacker, defender)) cover = 0;              // flank ignores cover
  return cover;
}
function isBackstab(attacker, defender) {
  if (attacker.classId !== 'rogue' && attacker.kind !== 'hero') return false;
  // striking from the side the defender is not facing
  return Math.sign(attacker.x - defender.x) === -defender.facing && attacker.y === defender.y
      || (attacker.classId === 'rogue' && !!attacker.statuses.stealth);
}
function heightDiff(battle, a, d) {
  return TERRAIN[tileAt(battle, a.x, a.y).terrain].height
       - TERRAIN[tileAt(battle, d.x, d.y).terrain].height;
}
function attackRangeOf(battle, unit) {
  let r = unit.rng;
  if (unit.classId === 'archer' && TERRAIN[tileAt(battle, unit.x, unit.y).terrain].height > 0) r += 1;
  return r;
}
function forecast(battle, attacker, defender, skillDef) {
  const power = skillDef ? skillDef.power : 1;
  const weather = WEATHER[battle.weather] || WEATHER.clear;
  let hit = attacker.hit + weather.hitMod;
  if (skillDef && skillDef.hitBonus) hit += skillDef.hitBonus;
  const cover = coverOf(battle, defender, attacker);
  hit -= cover;
  const hd = heightDiff(battle, attacker, defender);
  hit += hd * 0.07;
  const defTile = TERRAIN[tileAt(battle, defender.x, defender.y).terrain];
  if (defTile.avoid) hit -= defTile.avoid;
  if (defender.statuses.freeze) hit += 0.15;
  if (attacker.statuses.fear) hit -= 0.15;
  hit = clamp(hit, 0.25, 0.98);

  let crit = attacker.crit + (isBackstab(attacker, defender) ? 0.35 : 0);
  if (attacker.statuses.stealth) crit = 1;
  crit = clamp(crit, 0, 1);

  let atk = attacker.atk;
  if (attacker.statuses.fear) atk = Math.round(atk * 0.8);
  if (attacker.boss && attacker.enemyId === 'boss_gorefang' && attacker.hp < attacker.maxHp / 2) atk += 4;
  let dmg = Math.max(1, Math.round(atk * power) - defender.def);
  dmg = Math.round(dmg * (1 + hd * 0.10));
  if (skillDef && skillDef.id === 'smite' && defender.undead) dmg *= 2;
  if (skillDef && skillDef.executeBonus && defender.hp < defender.maxHp * 0.35)
    dmg = Math.round(dmg * (1 + skillDef.executeBonus));
  if (defender.statuses.marked) dmg = Math.round(dmg * 1.25);
  // knight bulwark passive
  const guard = battle.units.find(u => u.alive && u.side === defender.side
    && u.classId === 'knight' && u !== defender && manhattan(u, defender) === 1);
  if (guard) dmg = Math.max(1, dmg - 2);
  return { hit, crit, dmg, cover, heightDiff: hd, backstab: isBackstab(attacker, defender) };
}

/* ---------- applying damage / status ---------- */
function applyStatus(unit, status, turns, amount) {
  if (!status) return;
  unit.statuses[status] = { turns, amount: amount || 0 };
}
function dealDamage(battle, source, target, rawDmg, opts) {
  opts = opts || {};
  let dmg = rawDmg;
  if (target.statuses.shield && target.statuses.shield.amount > 0) {
    const absorbed = Math.min(target.statuses.shield.amount, dmg);
    target.statuses.shield.amount -= absorbed;
    dmg -= absorbed;
    if (target.statuses.shield.amount <= 0) delete target.statuses.shield;
  }
  target.hp -= dmg;
  if (source) source.damageDealt += rawDmg;
  let died = false;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; died = true;
    if (source) { source.kills++; }
    if (target.side === 'enemy') battle.stats.kills++;
    if (target.side === 'player' && target.kind === 'hero') battle.stats.heroesDown++;
  }
  return { dmg, died };
}
function tickStatuses(battle, unit, events) {
  // called at the start of the unit's side phase
  for (const [name, st] of Object.entries(unit.statuses)) {
    if (name === 'poison' || name === 'burn') {
      const d = name === 'poison' ? 4 : 5;
      const r = dealDamage(battle, null, unit, d);
      events.push({ type:'status', unit, status:name, dmg:r.dmg, died:r.died });
    }
    if (name === 'regen') {
      unit.hp = Math.min(unit.maxHp, unit.hp + 5);
      events.push({ type:'heal', unit, amount:5 });
    }
    st.turns--;
    if (st.turns <= 0) delete unit.statuses[name];
  }
  const t = tileAt(battle, unit.x, unit.y);
  const terr = TERRAIN[t.terrain];
  if (unit.alive && terr.dps && !unit.flying) {
    const r = dealDamage(battle, null, unit, terr.dps);
    events.push({ type:'terrain', unit, terrain:t.terrain, dmg:r.dmg, died:r.died });
  }
  if (unit.alive && terr.heal) {
    const amt = Math.min(terr.heal, unit.maxHp - unit.hp);
    if (amt > 0) { unit.hp += amt; events.push({ type:'heal', unit, amount:amt }); }
  }
  if (unit.alive && unit.regen && !unit.statuses.burn) {
    const amt = Math.min(unit.regen, unit.maxHp - unit.hp);
    if (amt > 0) { unit.hp += amt; events.push({ type:'heal', unit, amount:amt }); }
  }
  // cleric aura
  if (unit.alive && unit.side === 'player') {
    const cleric = battle.units.find(u => u.alive && u.classId === 'cleric' && u !== unit && manhattan(u, unit) === 1);
    if (cleric && unit.hp < unit.maxHp) {
      const amt = Math.min(3, unit.maxHp - unit.hp);
      unit.hp += amt; events.push({ type:'heal', unit, amount:amt });
    }
  }
}

/* ---------- skill area shapes ---------- */
function skillTiles(battle, caster, skillDef, tx, ty) {
  const tiles = [];
  const push = (x, y) => { if (tileAt(battle, x, y)) tiles.push({ x, y }); };
  switch (skillDef.shape) {
    case 'single': case 'ally': push(tx, ty); break;
    case 'self': push(caster.x, caster.y); break;
    case 'circle': {
      const r = skillDef.radius || 1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= r + (r > 1 ? 1 : 0)) push(tx + dx, ty + dy);
      break;
    }
    case 'cross':
      push(tx, ty); push(tx+1, ty); push(tx-1, ty); push(tx, ty+1); push(tx, ty-1); break;
    case 'line': {
      const dx = Math.sign(tx - caster.x), dy = Math.sign(ty - caster.y);
      const len = Math.max(Math.abs(tx - caster.x), Math.abs(ty - caster.y));
      for (let i = 1; i <= len; i++) push(caster.x + dx * i, caster.y + dy * i);
      break;
    }
    case 'fan': {
      const dx = Math.sign(tx - caster.x) || caster.facing, dy = Math.sign(ty - caster.y);
      push(caster.x + dx, caster.y + dy);
      push(caster.x + dx, caster.y + dy - 1); push(caster.x + dx, caster.y + dy + 1);
      push(caster.x + dx - (dy !== 0 ? 1 : 0), caster.y + dy);
      push(caster.x + dx + (dy !== 0 ? 1 : 0), caster.y + dy);
      break;
    }
    case 'summon': push(tx, ty); break;
  }
  return tiles;
}

/* ---------- objective checks ---------- */
function checkBattleEnd(battle) {
  if (battle.over) return battle.result;
  const heroes = aliveUnits(battle, 'player').filter(u => u.kind === 'hero');
  const foes = aliveUnits(battle, 'enemy');
  if (battle.objective === 'escort') {
    const npc = battle.units.find(u => u.uid === battle.escortUid);
    if (!npc || !npc.alive) { battle.over = true; battle.result = 'defeat'; return 'defeat'; }
    if ((battle.exitTiles || []).some(t => t.x === npc.x && t.y === npc.y)) {
      battle.over = true; battle.result = 'victory'; return 'victory';
    }
  }
  if (heroes.length === 0) { battle.over = true; battle.result = 'defeat'; return 'defeat'; }
  if (battle.objective === 'boss') {
    const bossAlive = foes.some(u => u.boss || u.summoner && battle.stageId === 'c2s4');
    if (!bossAlive && foes.length >= 0) {
      // boss stages: win when the boss/commander falls
      const hadBoss = battle.units.some(u => u.boss) || battle.stageId === 'c2s4';
      if (hadBoss) { battle.over = true; battle.result = 'victory'; return 'victory'; }
    }
  }
  if (foes.length === 0 && battle.objective !== 'hold' && battle.objective !== 'escort') {
    battle.over = true; battle.result = 'victory'; return 'victory';
  }
  if (battle.objective === 'hold' && battle.turn > battle.holdTurns) {
    battle.over = true; battle.result = 'victory'; return 'victory';
  }
  if (battle.objective === 'capture' && battle.captureProgress >= 3) {
    battle.over = true; battle.result = 'victory'; return 'victory';
  }
  return null;
}
function starsFor(battle) {
  if (battle.result !== 'victory') return 0;
  let stars = 1;
  if (battle.stats.heroesDown === 0) stars++;
  if (battle.turn <= 8) stars++;
  return stars;
}
