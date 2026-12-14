// Emberfall Tactics — main controller: save data, battle flow (player
// input, forecasts, skills, enemy phase animation), settlement,
// progression (XP / level-up / loot / achievements) and shot seeds.
'use strict';

const SAVE_KEY = 'emberfall-tactics-save-v1';
function defaultSave() {
  const heroes = {};
  for (const c of CLASSES)
    heroes[c.id] = { level:1, xp:0, boons:{}, promotion:null, equip:{ weapon:null, armor:null, trinket:null } };
  heroes.knight.equip.weapon = 'w1'; heroes.knight.equip.armor = 'a2';
  heroes.sword.equip.weapon = 'w2'; heroes.archer.equip.weapon = 'w3';
  heroes.cleric.equip.trinket = 't3'; heroes.rogue.equip.trinket = 't2';
  return {
    gold: 120, heroes,
    inventory: ['w1','w2','w3','a1','a2','t2','t3','t1'],
    consumables: { potion:2, elixir:1, bomb:1, tonic_item:1 },
    cleared: {}, achievements: [], seenEnemies: [],
    stats: { wins:0, kills:0, crits:0, arenaWins:0, bestWave:0, dailyDone:0, purchases:0 },
    settings: { lang:'en', difficulty:'normal', volume:0.7, music:true, grid:true, dmg:true, anim:1 },
  };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const base = defaultSave();
    const merged = Object.assign(base, parsed, {
      settings: Object.assign(base.settings, parsed.settings || {}),
      stats: Object.assign(base.stats, parsed.stats || {}),
      heroes: Object.assign(base.heroes, parsed.heroes || {}),
      consumables: Object.assign(base.consumables, parsed.consumables || {}),
    });
    for (const c of CLASSES) {           // v1 saves predate promotions
      const h = merged.heroes[c.id];
      if (!h.promotion) h.promotion = null;
      if (!h.boons) h.boons = {};
      if (!h.equip) h.equip = { weapon:null, armor:null, trinket:null };
    }
    return merged;
  } catch (e) { return defaultSave(); }
}
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) { /* private mode */ }
}
function applySettings() {
  AudioSys.volume = G.save.settings.volume;
  AudioSys.musicOn = G.save.settings.music;
  if (AudioSys.ctx) AudioSys.setVolume(G.save.settings.volume);
  if (!G.save.settings.music) AudioSys.stopMusic();
}

const G = {
  save: loadSave(),
  screen: 'title',
  campaignChapter: 1, campaignStage: null, codexTab: 'heroes',
  squad: ['knight','sword','archer','mage','cleric','rogue'],
  deployStage: null, deployMode: 'campaign',
  battle: null, selected: null, moveRange: null, hover: null, cursor: null,
  armedSkill: null, skillHoverTiles: null, pendingTarget: null,
  busy: false, undoState: null, tutorialStep: 0, shotMode: null,
};

/* ================= battle setup ================= */
function startBattleFromDeploy() {
  const info = modeBriefing();
  let seed, objective = 'rout', holdTurns = 0, reinforce = 0, scale = 1, foes = info.foes;
  if (G.deployMode === 'campaign' && G.deployStage) {
    const s = G.deployStage;
    seed = s.seed; objective = s.objective; holdTurns = s.holdTurns || 0;
    reinforce = s.reinforce || 0;
    scale = 1 + (s.chapter - 1) * 0.16 + (s.num - 1) * 0.05;
  } else if (G.deployMode === 'daily') {
    seed = hashSeed(new Date().toISOString().slice(0, 10));
  } else if (G.deployMode === 'endless') {
    seed = (Math.random() * 1e9) | 0; objective = 'hold'; holdTurns = 999;
  } else if (G.deployMode === 'arena') {
    seed = (Math.random() * 1e9) | 0; objective = 'boss'; scale = 1.15;
  } else {
    seed = (Math.random() * 1e9) | 0;
  }
  if (G.save.settings.difficulty === 'hard') scale *= 1.18;
  if (G.save.settings.difficulty === 'easy') scale *= 0.85;
  G.battle = createBattle({
    mode: G.deployMode, stageId: G.deployStage ? G.deployStage.id : null,
    theme: info.theme, seed, title: { en: info.title, zh: info.title },
    objective, holdTurns, weather: info.weather,
    escort: (G.deployMode === 'campaign' && G.deployStage) ? G.deployStage.escort : null,
    difficulty: G.save.settings.difficulty,
    squad: G.squad.slice(), foes, scale, save: G.save, reinforce,
    wave: G.deployMode === 'endless' ? 1 : 0,
  });
  for (const id of foes) if (!G.save.seenEnemies.includes(id)) G.save.seenEnemies.push(id);
  saveGame();
  enterBattle();
}
function enterBattle() {
  G.selected = null; G.moveRange = null; G.armedSkill = null;
  G.pendingTarget = null; G.busy = false; G.undoState = null;
  G.tutorialStep = 0;
  goScreen('battle');
  logLine(T('logStart'), 'lg-turn');
  logLine(T('yourMove'));
  refreshIntents(G.battle);
  if (G.battle.objective === 'escort') {
    const npc = G.battle.units.find(u => u.uid === G.battle.escortUid);
    logLine('♪ ' + T('escort').replace('{name}', L(npc.name)), 'lg-good');
    toast('♪ ' + T('escort').replace('{name}', L(npc.name)));
  }
  if (G.deployStage && G.deployStage.tutorial) logLine('💡 ' + T('tutorial1'), 'lg-good');
  selectUnit(aliveUnits(G.battle, 'player').find(u => u.kind === 'hero'));
  renderBattle();
  startBoardLoop();
}
function objectiveLabel() {
  const b = G.battle;
  if (b.mode === 'endless') return T('wave') + ' ' + b.wave + ' · ' + T('rout');
  if (b.objective === 'hold') return T('hold').replace('{n}', b.holdTurns);
  if (b.objective === 'capture') return T('capture') + ' (' + b.captureProgress + '/3)';
  if (b.objective === 'escort') {
    const npc = b.units.find(u => u.uid === b.escortUid);
    if (npc) {
      const dist = Math.max(0, (BOARD_W - 1) - npc.x);
      return (G.save.settings.lang === 'zh' ? '护送 ' : 'Escort ') + L(npc.name) + ' → ' +
        (G.save.settings.lang === 'zh' ? '出口' : 'exit') + ' · HP ' + npc.hp + '/' + npc.maxHp +
        ' · ' + dist + (G.save.settings.lang === 'zh' ? ' 格' : ' tiles');
    }
  }
  return T(b.objective);
}

/* ================= board loop & input ================= */
let boardLoopId = null;
function startBoardLoop() {
  cancelAnimationFrame(boardLoopId);
  const cv = $('#board');
  const ctx = cv.getContext('2d');
  const frame = () => {
    if (G.screen !== 'battle' || !G.battle) return;
    Render.drawBoard(ctx, G.battle, currentView());
    boardLoopId = requestAnimationFrame(frame);
  };
  frame();
}
function currentView() {
  const b = G.battle;
  const targets = new Set();
  if (G.selected && !G.selected.acted && b.phase === 'player' && !G.armedSkill) {
    for (const e of aliveUnits(b, 'enemy'))
      if (manhattan(G.selected, e) <= attackRangeOf(b, G.selected) && manhattan(G.selected, e) >= 1)
        targets.add(e.uid);
  }
  let path = null;
  if (G.selected && G.moveRange && G.hover && !G.selected.moved && G.moveRange.has(key(G.hover.x, G.hover.y)))
    path = pathTo(G.moveRange, G.hover.x, G.hover.y);
  return {
    selected: G.selected, moveRange: G.armedSkill ? null : G.moveRange,
    path, targets, hover: G.hover, cursor: G.cursor,
    skillTiles: G.skillHoverTiles,
    skillHeal: G.armedSkill && (G.armedSkill.kind === 'heal' || G.armedSkill.kind === 'buff'),
    showGrid: G.save.settings.grid,
    animUnit: G.animUnit || null,
  };
}
function boardPos(evt) {
  const rect = $('#board').getBoundingClientRect();
  const x = Math.floor((evt.clientX - rect.left) / rect.width * BOARD_W);
  const y = Math.floor((evt.clientY - rect.top) / rect.height * BOARD_H);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}
function bindBoardInput() {
  const cv = $('#board');
  cv.addEventListener('mousemove', e => {
    const p = boardPos(e);
    G.hover = p;
    if (G.armedSkill && G.selected) updateSkillPreview(p);
  });
  cv.addEventListener('mouseleave', () => { G.hover = null; G.skillHoverTiles = null; });
  cv.addEventListener('click', e => {
    const p = boardPos(e);
    if (p) handleTileClick(p.x, p.y);
  });
  document.addEventListener('keydown', e => {
    if (G.screen !== 'battle' || !G.battle) return;
    const cur = G.cursor || (G.selected ? { x: G.selected.x, y: G.selected.y } : { x: 1, y: 5 });
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') G.cursor = { x: cur.x, y: Math.max(0, cur.y - 1) };
    else if (k === 'arrowdown' || k === 's') G.cursor = { x: cur.x, y: Math.min(BOARD_H - 1, cur.y + 1) };
    else if (k === 'arrowleft' || k === 'a') G.cursor = { x: Math.max(0, cur.x - 1), y: cur.y };
    else if (k === 'arrowright' || k === 'd') G.cursor = { x: Math.min(BOARD_W - 1, cur.x + 1), y: cur.y };
    else if (k === ' ' || k === 'enter') { e.preventDefault(); if (G.cursor) handleTileClick(G.cursor.x, G.cursor.y); }
    else if (k === 'tab') { e.preventDefault(); cycleHero(); }
    else if (k === 'e') endPlayerTurn();
    else if (k === 'escape') { G.armedSkill = null; G.skillHoverTiles = null; G.pendingTarget = null; renderSidePanel(); }
    if (G.armedSkill && G.cursor) updateSkillPreview(G.cursor);
  });
}
function cycleHero() {
  const heroes = aliveUnits(G.battle, 'player').filter(u => u.kind === 'hero' && !u.acted);
  if (!heroes.length) return;
  const idx = heroes.indexOf(G.selected);
  selectUnit(heroes[(idx + 1) % heroes.length]);
  renderBattle();
}
function selectUnit(u) {
  G.selected = u || null;
  G.armedSkill = null; G.skillHoverTiles = null; G.pendingTarget = null;
  G.moveRange = (u && u.side === 'player' && !u.moved && !u.acted && G.battle.phase === 'player')
    ? movementRange(G.battle, u) : null;
  if (u) { G.cursor = { x: u.x, y: u.y }; AudioSys.select(); }
}
function updateSkillPreview(p) {
  if (!p || !G.selected || !G.armedSkill) { G.skillHoverTiles = null; return; }
  const s = G.armedSkill;
  const anchor = (s.shape === 'self' || s.shape === 'circle' && s.range === 0)
    ? { x: G.selected.x, y: G.selected.y } : p;
  G.skillHoverTiles = skillTiles(G.battle, G.selected, s, anchor.x, anchor.y);
}

async function handleTileClick(x, y) {
  const b = G.battle;
  if (!b || b.over || G.busy || b.phase !== 'player') return;
  AudioSys.ensure();
  const clicked = unitAt(b, x, y);
  const sel = G.selected;

  // armed skill targeting
  if (G.armedSkill && sel && !sel.acted) {
    if (await tryUseSkill(sel, G.armedSkill, x, y)) return;
  }
  // attack a marked enemy (forecast first)
  if (sel && !sel.acted && clicked && clicked.side === 'enemy'
      && manhattan(sel, clicked) <= attackRangeOf(b, sel)) {
    G.pendingTarget = clicked;
    AudioSys.click();
    renderSidePanel();
    return;
  }
  // select own hero
  if (clicked && clicked.side === 'player') {
    selectUnit(clicked); renderBattle(); return;
  }
  // inspect enemy
  if (clicked && clicked.side === 'enemy') {
    G.selected = clicked; G.moveRange = null; G.pendingTarget = null;
    renderBattle(); return;
  }
  // move selected hero
  if (sel && sel.side === 'player' && !sel.moved && !sel.acted
      && G.moveRange && G.moveRange.has(key(x, y))) {
    await moveUnitAnimated(sel, pathTo(G.moveRange, x, y), true);
    G.moveRange = null;
    if (sel.kind === 'npc') {
      sel.acted = true;
      if (checkEnd()) return;
      const next = aliveUnits(b, 'player').find(u => u.kind === 'hero' && !u.acted);
      if (next) selectUnit(next);
    }
    if (G.tutorialStep === 0 && G.deployStage && G.deployStage.tutorial) {
      G.tutorialStep = 1; logLine('💡 ' + T('tutorial2'), 'lg-good');
    }
    renderBattle();
    return;
  }
}
async function moveUnitAnimated(unit, path, isPlayer) {
  if (!path || path.length < 2) { unit.moved = true; return; }
  if (isPlayer) G.undoState = { unit, x: unit.x, y: unit.y };
  G.busy = true;
  AudioSys.move();
  const stepMs = 130 / G.save.settings.anim;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    unit.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : unit.facing;
    const t0 = performance.now();
    await new Promise(resolve => {
      const tick = now => {
        const f = Math.min(1, (now - t0) / stepMs);
        G.animUnit = { unit,
          px: (from.x + (to.x - from.x) * f) * TILE + TILE / 2,
          py: (from.y + (to.y - from.y) * f) * TILE + TILE / 2 - Math.sin(f * Math.PI) * 7 };
        if (f < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.x = to.x; unit.y = to.y;
    if (unit.statuses.bleed) {
      const r = dealDamage(G.battle, null, unit, 2);
      floater(unit, '-2 🩸', 'status');
      if (r.died) { onUnitDeath(unit, null); break; }
    }
  }
  G.animUnit = null;
  unit.moved = true;
  G.busy = false;
  // chest loot
  const t = tileAt(G.battle, unit.x, unit.y);
  if (t && t.terrain === 'chest' && unit.side === 'player' && unit.kind !== 'npc') {
    t.terrain = 'ruins';
    const gold = 30 + ((G.battle.rng() * 50) | 0);
    G.save.gold += gold;
    const unowned = EQUIPMENT.filter(e => !G.save.inventory.includes(e.id));
    let itemText = '';
    if (unowned.length && G.battle.rng() < 0.75) {
      const item = unowned[(G.battle.rng() * unowned.length) | 0];
      G.save.inventory.push(item.id);
      itemText = ' + ' + item.icon + ' ' + L(item.name);
    }
    AudioSys.coin();
    toast('▣ ' + T('chestLoot') + ': +' + gold + ' ' + T('gold') + itemText);
    logLine('▣ ' + L(unit.name) + ' · +' + gold + ' ' + T('gold') + itemText, 'lg-good');
    saveGame(); renderTopbar();
  }
  // lancer free strike
  if (unit.side === 'enemy') {
    const lancer = aliveUnits(G.battle, 'player').find(u => u.classId === 'spear'
      && manhattan(u, unit) === 1 && !u._lancerUsed);
    if (lancer) {
      lancer._lancerUsed = true;
      logLine('♆ ' + L(lancer.name) + ' — ' + (G.save.settings.lang === 'zh' ? '架枪反击！' : 'brace strike!'), 'lg-good');
      await performAttack(lancer, unit, null, { free: true });
    }
  }
}

/* ================= combat actions ================= */
function floater(unit, text, cls) {
  if (!G.save.settings.dmg) return;
  const el = document.createElement('div');
  el.className = 'floater ' + (cls || 'dmg');
  el.textContent = text;
  el.style.left = (unit.x * TILE + TILE / 2) + 'px';
  el.style.top = (unit.y * TILE + 8) + 'px';
  $('#floaters').appendChild(el);
  setTimeout(() => el.remove(), 1300);
}
function logLine(text, cls) {
  if (!G.battle) return;
  G.battle.log.push({ text, cls: cls || '' });
  const log = $('#battle-log');
  if (log) {
    log.innerHTML = G.battle.log.slice(-60).map(l =>
      '<div class="' + l.cls + '">' + esc(l.text) + '</div>').join('');
    log.scrollTop = log.scrollHeight;
  }
}
function onUnitDeath(unit, killer) {
  AudioSys.death();
  Render.burst(unit.x * TILE + TILE / 2, unit.y * TILE + TILE / 2,
    unit.side === 'player' ? '#6ab0f5' : '#ff8a5f', 26, 2.8);
  logLine('☠ ' + L(unit.name) + (G.save.settings.lang === 'zh' ? ' 倒下了' : ' has fallen'),
    unit.side === 'player' ? 'lg-bad' : 'lg-good');
  if (unit.boss) unlockAchievement('boss_slayer');
  if (killer && killer.classId === 'rogue' && G._lastBackstab) {
    G.battle.stats.backstabKill = true;
    unlockAchievement('backstab_kill');
  }
}
async function performAttack(attacker, defender, skillDef, opts) {
  opts = opts || {};
  const b = G.battle;
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const hits = skillDef && skillDef.hits ? skillDef.hits : 1;
  if (attacker.rng >= 3 || (skillDef && skillDef.range >= 3)) AudioSys.bow(); else AudioSys.swing();
  await wait(180 / G.save.settings.anim);
  for (let h = 0; h < hits; h++) {
    if (!defender.alive) break;
    const f = forecast(b, attacker, defender, skillDef);
    G._lastBackstab = f.backstab;
    if (b.rng() > f.hit) {
      floater(defender, G.save.settings.lang === 'zh' ? '闪避' : 'MISS', 'miss');
      AudioSys.miss();
      logLine(L(attacker.name) + ' → ' + L(defender.name) + ' · ' +
        (G.save.settings.lang === 'zh' ? '未命中' : 'missed'));
      continue;
    }
    let dmg = f.dmg;
    const crit = b.rng() < f.crit;
    if (crit) {
      dmg = Math.round(dmg * 1.6);
      if (attacker.side === 'player') { b.stats.crits++; G.save.stats.crits++; }
      AudioSys.crit(); Render.shake = 7;
    } else AudioSys.hit();
    const r = dealDamage(b, attacker, defender, dmg);
    floater(defender, (crit ? '💥 ' : '') + '-' + r.dmg, crit ? 'crit' : 'dmg');
    Render.burst(defender.x * TILE + TILE / 2, defender.y * TILE + TILE / 2,
      crit ? '#ffcf3f' : '#ffb27a', crit ? 22 : 12, 2.4);
    logLine(L(attacker.name) + ' → ' + L(defender.name) + ' · -' + r.dmg +
      (crit ? ' CRIT' : '') + (f.backstab ? ' 🗡' : ''), crit ? 'lg-crit' : '');
    if (skillDef && skillDef.drain && attacker.alive && r.dmg > 0) {
      const healed = Math.min(Math.round(r.dmg * skillDef.drain), attacker.maxHp - attacker.hp);
      if (healed > 0) { attacker.hp += healed; floater(attacker, '+' + healed + ' ✚', 'heal'); }
    }
    if (skillDef && skillDef.status && defender.alive) {
      applyStatus(defender, skillDef.status, skillDef.statusTurns || 2);
      floater(defender, STATUS[skillDef.status].icon + ' ' + L(STATUS[skillDef.status].name), 'status');
    }
    if (attacker.classId === 'alchemist' && !skillDef) {
      for (const n of aliveUnits(b, defender.side).filter(u => u !== defender && manhattan(u, defender) === 1)) {
        const sr = dealDamage(b, attacker, n, Math.max(1, Math.round(dmg * 0.3)));
        floater(n, '-' + sr.dmg, 'dmg');
        if (sr.died) onUnitDeath(n, attacker);
      }
    }
    if (r.died) onUnitDeath(defender, attacker);
    await wait(240 / G.save.settings.anim);
  }
  if (attacker.statuses.stealth) delete attacker.statuses.stealth;
  // riposte passive
  if (!opts.free && defender.alive && defender.classId === 'sword'
      && manhattan(attacker, defender) === 1 && attacker.alive) {
    logLine('⚔ ' + L(defender.name) + ' ' + (G.save.settings.lang === 'zh' ? '招架反击' : 'ripostes'), 'lg-good');
    await performAttack(defender, attacker, { power: 0.5 }, { free: true });
  }
  renderBattle();
  checkEnd();
}
async function tryUseSkill(caster, s, tx, ty) {
  const b = G.battle;
  const dist = manhattan(caster, { x: tx, y: ty });
  const anchorSelf = s.shape === 'self' || (s.shape === 'circle' && s.range === 0);
  if (!anchorSelf && dist > s.range) {
    toast(G.save.settings.lang === 'zh' ? '超出技能范围' : 'Out of skill range');
    return true;
  }
  const tiles = skillTiles(b, caster, s, anchorSelf ? caster.x : tx, anchorSelf ? caster.y : ty);
  const inTiles = u => tiles.some(t => t.x === u.x && t.y === u.y);

  if (s.kind === 'summon') {
    if (unitAt(b, tx, ty) || TERRAIN[tileAt(b, tx, ty).terrain].cost >= 90) {
      toast(G.save.settings.lang === 'zh' ? '需要空地' : 'Needs an empty tile'); return true;
    }
    b.units.push(makeGolem(caster, tx, ty));
    AudioSys.buff(); Render.ring(tx * TILE + TILE / 2, ty * TILE + TILE / 2, '#8fe38f');
    logLine('♟ ' + L(caster.name) + ' · ' + L(s.name), 'lg-good');
  } else if (s.kind === 'heal') {
    const targets = aliveUnits(b, 'player').filter(inTiles);
    if (!targets.length) { toast(G.save.settings.lang === 'zh' ? '范围内没有友军' : 'No ally in area'); return true; }
    AudioSys.heal();
    for (const t of targets) {
      const amt = Math.min(s.power, t.maxHp - t.hp);
      t.hp += amt;
      if (s.status) applyStatus(t, s.status, s.statusTurns || 2);
      floater(t, '+' + amt + ' ✚', 'heal');
      Render.burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, '#8fe38f', 12, 1.6);
    }
    logLine('✚ ' + L(caster.name) + ' · ' + L(s.name), 'lg-good');
  } else if (s.kind === 'buff') {
    const targets = s.shape === 'circle' ? aliveUnits(b, 'player').filter(inTiles)
      : s.shape === 'ally' ? aliveUnits(b, 'player').filter(u => u.x === tx && u.y === ty)
      : [caster];
    if (!targets.length) { toast(G.save.settings.lang === 'zh' ? '请选择友军' : 'Choose an ally'); return true; }
    AudioSys.buff();
    for (const t of targets) {
      if (s.cleanse) for (const k of Object.keys(t.statuses))
        if (!['shield','haste','stealth','regen'].includes(k)) delete t.statuses[k];
      if (s.status) applyStatus(t, s.status, s.statusTurns || 2, s.shieldAmt || s.selfShield || 0);
      floater(t, s.icon + ' ' + L(s.name), 'heal');
      Render.ring(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, '#bcd9f5');
    }
    logLine(s.icon + ' ' + L(caster.name) + ' · ' + L(s.name), 'lg-good');
  } else if (s.kind === 'debuff') {
    const target = unitAt(b, tx, ty);
    if (!target || target.side !== 'enemy') { toast(G.save.settings.lang === 'zh' ? '请选择敌人' : 'Choose an enemy'); return true; }
    applyStatus(target, s.status, s.statusTurns || 2);
    AudioSys.debuff();
    floater(target, STATUS[s.status].icon + ' ' + L(STATUS[s.status].name), 'status');
    logLine(s.icon + ' ' + L(caster.name) + ' → ' + L(target.name) + ' · ' + L(s.name));
  } else { // damage
    const targets = aliveUnits(b, 'enemy').filter(inTiles);
    if (!targets.length) { toast(G.save.settings.lang === 'zh' ? '范围内没有敌人' : 'No enemy in area'); return true; }
    if (s.id === 'fireball' || s.id === 'meteor') { AudioSys.fire(); Render.shake = s.id === 'meteor' ? 10 : 5; }
    else if (s.id === 'frost' || s.id === 'frostbomb') AudioSys.frost();
    else if (s.id === 'chain') AudioSys.zap();
    else AudioSys.swing();
    logLine(s.icon + ' ' + L(caster.name) + ' · ' + L(s.name));
    for (const t of targets) {
      Render.burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2,
        s.id.includes('frost') ? '#bfe6f5' : '#ff9a4d', 16, 2.4);
      await performAttack(caster, t, s, { free: true });
    }
    if (s.chain) {
      const extra = aliveUnits(b, 'enemy')
        .filter(u => !targets.includes(u) && targets.some(t => manhattan(u, t) <= 2))
        .slice(0, s.chain);
      for (const t of extra) await performAttack(caster, t, { power: 0.6 }, { free: true });
    }
  }
  caster.cooldowns[s.id] = s.cd;
  caster.acted = true;
  G.armedSkill = null; G.skillHoverTiles = null; G.undoState = null;
  await wait(200 / G.save.settings.anim);
  afterHeroAction(caster);
  return true;
}
function afterHeroAction(unit) {
  renderBattle();
  if (checkEnd()) return;
  const next = aliveUnits(G.battle, 'player').find(u => u.kind === 'hero' && !u.acted);
  if (next && G.selected === unit) { selectUnit(next); renderBattle(); }
  else if (!next) toast(G.save.settings.lang === 'zh' ? '全员行动完毕，可结束回合' : 'Everyone has acted — End Turn when ready');
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ================= turn flow ================= */
async function endPlayerTurn() {
  const b = G.battle;
  if (!b || b.over || G.busy || b.phase !== 'player') return;
  G.busy = true;
  G.selected = null; G.moveRange = null; G.armedSkill = null; G.pendingTarget = null;
  // capture progress
  if (b.objective === 'capture') {
    const obj = b.tiles.flat().find(t => t.objective);
    const holder = obj && unitAt(b, obj.x, obj.y);
    if (holder && holder.side === 'player') {
      b.captureProgress++;
      logLine('⚑ ' + (G.save.settings.lang === 'zh' ? '据点占领进度 ' : 'Capture progress ') + b.captureProgress + '/3', 'lg-good');
      AudioSys.buff();
    } else if (holder && holder.side === 'enemy' && b.captureProgress > 0) {
      b.captureProgress--;
      logLine('⚑ ' + (G.save.settings.lang === 'zh' ? '敌军夺回据点，进度 -1' : 'Enemy retakes the point, progress −1'), 'lg-bad');
    }
  }
  if (checkEnd()) { G.busy = false; return; }
  b.phase = 'enemy';
  showPhaseBanner(T('enemyPhase'));
  AudioSys.enemyTurn();
  renderBattle();
  await wait(750 / G.save.settings.anim);
  await runEnemyPhase();
  if (b.over) { G.busy = false; return; }
  // new player turn
  b.turn++;
  b.phase = 'player';
  const events = [];
  for (const u of aliveUnits(b, 'player')) {
    u.moved = false; u.acted = false; u._lancerUsed = false;
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
    tickStatuses(b, u, events);
  }
  applyPhaseEvents(events);
  // reinforcements
  if (b.reinforceTurn && b.turn === b.reinforceTurn && !b.reinforced) {
    b.reinforced = true;
    placeEnemies(b, ['wolfrider','goblin','skelarcher'], 1);
    logLine('⚠ ' + (G.save.settings.lang === 'zh' ? '敌方增援从地图边缘入场！' : 'Enemy reinforcements enter from the edge!'), 'lg-bad');
    toast('⚠ ' + (G.save.settings.lang === 'zh' ? '敌方增援抵达' : 'Enemy reinforcements'));
    AudioSys.enemyTurn();
  }
  refreshIntents(b);
  showPhaseBanner(T('playerPhase') + ' · ' + T('turn') + ' ' + b.turn);
  AudioSys.turnStart();
  logLine('— ' + T('turn') + ' ' + b.turn + ' —', 'lg-turn');
  G.busy = false;
  if (checkEnd()) return;
  const first = aliveUnits(b, 'player').find(u => u.kind === 'hero' && !u.acted);
  if (first) selectUnit(first);
  renderBattle();
}
function applyPhaseEvents(events) {
  for (const ev of events) {
    if (ev.type === 'status') {
      floater(ev.unit, '-' + ev.dmg + ' ' + STATUS[ev.status].icon, 'status');
      if (ev.died) onUnitDeath(ev.unit, null);
    } else if (ev.type === 'terrain') {
      floater(ev.unit, '-' + ev.dmg + ' ' + TERRAIN[ev.terrain].icon, 'status');
      if (ev.died) onUnitDeath(ev.unit, null);
    } else if (ev.type === 'heal') {
      floater(ev.unit, '+' + ev.amount + ' ✚', 'heal');
    } else if (ev.type === 'aoe') {
      floater(ev.unit, '-' + ev.dmg + ' 🔥', 'dmg');
      Render.burst(ev.unit.x * TILE + TILE / 2, ev.unit.y * TILE + TILE / 2, '#ff9a4d', 14, 2.2);
      if (ev.died) onUnitDeath(ev.unit, null);
    } else if (ev.type === 'bossPhase' || ev.type === 'reinforce') {
      logLine('♔ ' + L(ev.text), 'lg-bad');
      toast(L(ev.text));
      Render.shake = 6;
    }
  }
}
async function runEnemyPhase() {
  const b = G.battle;
  const events = [];
  for (const u of aliveUnits(b, 'enemy')) {
    u.moved = false; u.acted = false;
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
    tickStatuses(b, u, events);
  }
  applyPhaseEvents(events);
  applyPhaseEvents(bossPhaseEvents(b));
  renderBattle();
  if (checkEnd()) return;
  const order = aliveUnits(b, 'enemy').sort((a, c) => c.spd - a.spd);
  for (const unit of order) {
    if (!unit.alive || b.over) continue;
    if (unit.statuses.stun) {
      floater(unit, '✦ ' + L(STATUS.stun.name), 'status');
      logLine('✦ ' + L(unit.name) + ' ' + (G.save.settings.lang === 'zh' ? '眩晕，跳过行动' : 'is stunned'));
      await wait(320 / G.save.settings.anim);
      continue;
    }
    const action = aiChooseAction(b, unit);
    if (!action) continue;
    selectUnit(null); G.selected = unit;
    renderBattle();
    await wait(240 / G.save.settings.anim);
    if (action.type === 'heal') {
      const amt = Math.min(action.amount, action.target.maxHp - action.target.hp);
      action.target.hp += amt;
      floater(action.target, '+' + amt + ' ✚', 'heal');
      AudioSys.heal();
      logLine('✚ ' + L(unit.name) + ' → ' + L(action.target.name) + ' +' + amt, 'lg-bad');
    } else if (action.type === 'summon') {
      const skel = makeEnemy('skeleton', action.at.x, action.at.y, 1);
      b.units.push(skel);
      Render.ring(action.at.x * TILE + TILE / 2, action.at.y * TILE + TILE / 2, '#cdb2ee');
      AudioSys.debuff();
      logLine('☠ ' + L(unit.name) + ' ' + (G.save.settings.lang === 'zh' ? '召唤了骷髅兵' : 'raises a skeleton'), 'lg-bad');
    } else {
      if (action.moveTo && (action.moveTo.x !== unit.x || action.moveTo.y !== unit.y)) {
        const range = movementRange(b, unit);
        if (range.has(key(action.moveTo.x, action.moveTo.y)))
          await moveUnitAnimated(unit, pathTo(range, action.moveTo.x, action.moveTo.y), false);
      }
      if (action.type === 'attack' && action.target.alive && unit.alive
          && manhattan(unit, action.target) <= attackRangeOf(b, unit)) {
        await performAttack(unit, action.target, null);
      } else if (action.type === 'skill' && unit.alive) {
        await castEnemySkill(unit, action);
      }
    }
    unit.acted = true;
    renderBattle();
    if (checkEnd()) return;
    await wait(170 / G.save.settings.anim);
  }
}
/* Enemy active skill execution: named, cooldown-gated, telegraphed by
   the intent bubble. Shapes reuse skillTiles; damage goes through the
   same forecast/performAttack path as hero skills.                  */
async function castEnemySkill(unit, action) {
  const b = G.battle, s = action.skill;
  unit.cooldowns[s.id] = s.cd;
  logLine(s.icon + ' ' + L(unit.name) + ' · ' + L(s.name) +
    (action.target ? ' → ' + L(action.target.name) : ''), 'lg-bad');
  floater(unit, s.icon + ' ' + L(s.name), 'status');
  if (s.kind === 'buff') {
    AudioSys.debuff();
    if (s.status) applyStatus(unit, s.status, s.statusTurns || 2, s.shieldAmt || s.selfShield || 0);
    Render.ring(unit.x * TILE + TILE / 2, unit.y * TILE + TILE / 2, '#cdb2ee');
    await wait(280 / G.save.settings.anim);
    return;
  }
  if (s.kind === 'heal') {
    const t = action.target;
    if (t && t.alive) {
      const amt = Math.min(s.power, t.maxHp - t.hp);
      t.hp += amt;
      floater(t, '+' + amt + ' ✚', 'heal');
      AudioSys.heal();
    }
    await wait(280 / G.save.settings.anim);
    return;
  }
  // damage: anchor tiles on the chosen target (line shapes aim at it)
  const anchor = (s.shape === 'circle' && s.range <= 1)
    ? { x: unit.x, y: unit.y } : (action.at || { x: unit.x, y: unit.y });
  if (manhattan(unit, anchor) > s.range && s.shape !== 'circle') return;
  const tiles = skillTiles(b, unit, s, anchor.x, anchor.y);
  const targets = aliveUnits(b, 'player').filter(u => tiles.some(t => t.x === u.x && t.y === u.y));
  if (!targets.length) return;
  if (s.id.includes('ember') || s.id.includes('immolate')) { AudioSys.fire(); Render.shake = 5; }
  else if (s.id.includes('chill') || s.id.includes('winter')) AudioSys.frost();
  else AudioSys.debuff();
  for (const t of targets) {
    Render.burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, '#cdb2ee', 14, 2.2);
    await performAttack(unit, t, s, { free: true });
    if (b.over) return;
  }
}

/* Battle consumables bought in the shop. Using one is the hero's
   action for the turn (Swift Tonic instead refreshes movement).     */
async function useItem(itemId) {
  const b = G.battle, sel = G.selected;
  if (!b || !sel || sel.kind !== 'hero' || sel.acted || G.busy || b.phase !== 'player') return;
  if ((G.save.consumables[itemId] || 0) <= 0) return;
  const lang = G.save.settings.lang;
  G.save.consumables[itemId]--;
  const item = SHOP_ITEM_BY_ID[itemId];
  logLine(item.icon + ' ' + L(sel.name) + ' · ' + L(item.name), 'lg-good');
  if (itemId === 'potion') {
    const amt = Math.min(20, sel.maxHp - sel.hp);
    sel.hp += amt; floater(sel, '+' + amt + ' ✚', 'heal'); AudioSys.heal();
    sel.acted = true;
  } else if (itemId === 'elixir') {
    for (const k of Object.keys(sel.statuses))
      if (!['shield','haste','stealth','regen'].includes(k)) delete sel.statuses[k];
    applyStatus(sel, 'shield', 2, 12);
    floater(sel, '✧ ' + L(item.name), 'heal'); AudioSys.buff();
    sel.acted = true;
  } else if (itemId === 'bomb') {
    AudioSys.fire(); Render.shake = 6;
    Render.burst(sel.x * TILE + TILE / 2, sel.y * TILE + TILE / 2, '#ff9a4d', 30, 3);
    for (const e of aliveUnits(b, 'enemy').filter(u => manhattan(u, sel) === 1)) {
      const r = dealDamage(b, sel, e, 16);
      floater(e, '-' + r.dmg + ' 💥', 'crit');
      if (r.died) onUnitDeath(e, sel);
    }
    sel.acted = true;
  } else if (itemId === 'tonic_item') {
    applyStatus(sel, 'haste', 2);
    sel.moved = false;
    floater(sel, '➤ ' + L(item.name), 'heal'); AudioSys.buff();
    saveGame(); selectUnit(sel); renderBattle();
    toast(lang === 'zh' ? '可再次移动' : 'May move again');
    return;
  }
  G.undoState = null;
  saveGame();
  await wait(220 / G.save.settings.anim);
  afterHeroAction(sel);
}

function showPhaseBanner(text) {
  const el = $('#phase-banner');
  el.innerHTML = '<span>' + esc(text) + '</span>';
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 1050);
}

/* ================= battle rendering (DOM side) ================= */
function renderBattle() {
  const b = G.battle;
  if (!b) return;
  $('#battle-head').innerHTML =
    '<span class="bh-title">' + esc(L(b.title)) + '</span>' +
    '<span class="turn-pill ' + b.phase + '">' + T('turn') + ' ' + b.turn + ' · ' +
      (b.phase === 'player' ? T('playerPhase') : T('enemyPhase')) + '</span>' +
    '<span class="objective-line">⚑ ' + esc(objectiveLabel()) + '</span>' +
    '<span class="chip blue">' + WEATHER[b.weather].icon + ' ' + L(WEATHER[b.weather].name) + '</span>' +
    '<span class="chip">⚔ ' + aliveUnits(b, 'player').filter(u => u.kind === 'hero').length +
      ' vs ' + aliveUnits(b, 'enemy').length + '</span>' +
    '<span class="chip gold">◉ ' + G.save.gold + '</span>';
  $('#battle-foot').innerHTML =
    '<button class="btn primary" id="btn-end-turn"' + (b.phase !== 'player' || G.busy ? ' disabled' : '') + '>' + T('endTurn') + '</button>' +
    '<button class="btn" id="btn-undo"' + (G.undoState && !G.busy ? '' : ' disabled') + '>' + T('undo') + '</button>' +
    '<button class="btn" id="btn-wait"' + (G.selected && G.selected.side === 'player' && !G.selected.acted && !G.busy ? '' : ' disabled') + '>' + T('wait') + '</button>' +
    '<button class="btn" id="btn-flee">' + (G.save.settings.lang === 'zh' ? '撤退' : 'Retreat') + '</button>' +
    '<span class="hint">' + (G.save.settings.lang === 'zh'
      ? '蓝格=移动范围 · 红圈=可攻击 · Tab 切英雄 · E 结束回合'
      : 'Blue = move range · red reticle = attackable · Tab next hero · E end turn') + '</span>';
  const endBtn = $('#btn-end-turn');
  if (endBtn) endBtn.onclick = () => endPlayerTurn();
  const undoBtn = $('#btn-undo');
  if (undoBtn) undoBtn.onclick = () => {
    const u = G.undoState;
    if (!u) return;
    u.unit.x = u.x; u.unit.y = u.y; u.unit.moved = false;
    G.undoState = null;
    selectUnit(u.unit);
    renderBattle();
  };
  const waitBtn = $('#btn-wait');
  if (waitBtn) waitBtn.onclick = () => {
    if (G.selected) { G.selected.acted = true; G.selected.moved = true; G.undoState = null; afterHeroAction(G.selected); }
  };
  const fleeBtn = $('#btn-flee');
  if (fleeBtn) fleeBtn.onclick = () => {
    if (confirm(G.save.settings.lang === 'zh' ? '撤退将判定为败北，确定？' : 'Retreat counts as defeat. Sure?')) {
      G.battle.over = true; G.battle.result = 'defeat';
      settleBattle();
    }
  };
  renderSidePanel();
}
function unitCardHtml(u) {
  const lang = G.save.settings.lang;
  const terr = TERRAIN[G.battle.tiles[u.y][u.x].terrain];
  const frac = clamp(u.hp / u.maxHp, 0, 1);
  const statusChips = Object.entries(u.statuses).map(([name, st]) =>
    '<span class="chip purple">' + STATUS[name].icon + ' ' + L(STATUS[name].name) + ' ' + st.turns +
    (name === 'shield' ? ' (' + st.amount + ')' : '') + '</span>').join('');
  return '<div class="unit-card' + (u.side === 'enemy' ? ' enemy-card' : '') + '">' +
    '<div class="uc-head"><div class="uc-badge" style="background:' + u.color + '">' + u.icon + '</div>' +
    '<div><div class="uc-name">' + L(u.name) + (u.boss ? ' <span class="chip red">BOSS</span>' : '') +
    (u.promotion ? ' <span class="chip gold">★ ' + T('promotion') + '</span>' : '') +
    (u.kind === 'npc' ? ' <span class="chip gold">♪ ' + (lang === 'zh' ? '护送对象' : 'ESCORT') + '</span>' : '') + '</div>' +
    '<div class="uc-sub">' + L(u.className) + ' · ' + T('level') + ' ' + u.level + ' · ' +
      terr.icon + ' ' + L(terr.name) +
      (terr.cover ? ' · ' + (lang === 'zh' ? '掩体' : 'cover') + ' ' + Math.round(terr.cover * 100) + '%' : '') +
      (terr.height ? ' · ▲' + terr.height : '') + '</div></div></div>' +
    '<div class="hp-bar"><div class="hp-fill' + (u.side === 'enemy' ? ' enemy' : frac < 0.3 ? ' low' : '') +
      '" style="width:' + Math.round(frac * 100) + '%"></div></div>' +
    '<div class="hp-text"><span>' + T('hp') + ' ' + u.hp + ' / ' + u.maxHp + '</span><span>' +
      (u.side === 'player'
        ? (u.acted ? '✓ ' + (lang === 'zh' ? '已行动' : 'acted') : '● ' + (lang === 'zh' ? '可行动' : 'ready') +
           ' · ' + T('ap') + ' ' + (u.moved ? '1' : '2') + '/2')
        : T('xp') + ' ' + (u.xp || 0)) + '</span></div>' +
    '<div class="uc-stats">' +
      [[T('atk'), u.atk], [T('def'), u.def], [T('mov'), effectiveMov(u)], [T('rng'), attackRangeOf(G.battle, u)],
       [T('hit'), Math.round(u.hit * 100) + '%'], [T('crit'), Math.round(u.crit * 100) + '%'],
       [T('spd'), u.spd], [lang === 'zh' ? '击杀' : 'Kills', u.kills]]
      .map(([k, v]) => '<div class="uc-stat"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>').join('') +
    '</div>' +
    (statusChips ? '<div class="status-row">' + statusChips + '</div>' : '') +
    (u.side === 'enemy' && u.intent
      ? '<div class="intent-line">' + u.intent.icon + ' <b>' + T('intent') + ':</b> ' + esc(L(u.intent.text)) + '</div>' : '') +
    (u.side === 'enemy' && u.skills && u.skills.length
      ? '<div class="intent-line dim">' + u.skills.map(sk => {
          const cd = u.cooldowns[sk.id] || 0;
          return sk.icon + ' ' + L(sk.name) + (cd > 0 ? ' (' + T('cooldown') + ' ' + cd + ')' : ' ✓');
        }).join(' · ') + '</div>' : '') +
    (u.kind === 'npc' ? '<div class="intent-line">' + L(u.passive) + '</div>' : '') +
    '</div>';
}
function renderSidePanel() {
  const b = G.battle;
  if (!b) return;
  const lang = G.save.settings.lang;
  let html = '';
  // squad strip
  html += '<div class="squad-strip">' + b.units.filter(u => u.kind === 'hero').map(u =>
    '<div class="squad-dot' + (u.acted ? ' done' : '') + (!u.alive ? ' dead' : '') +
    (G.selected === u ? ' selected' : '') + '" data-squad="' + u.uid + '" title="' + esc(L(u.name)) + '">' +
    '<div class="sd-icon" style="color:' + lighten(u.color, 0.35) + '">' + u.icon + '</div>' +
    '<div class="sd-hp"><i style="width:' + Math.round(clamp(u.hp / u.maxHp, 0, 1) * 100) + '%"></i></div></div>').join('') + '</div>';
  const sel = G.selected;
  if (sel) html += unitCardHtml(sel);
  // forecast / confirm
  if (G.pendingTarget && sel && sel.side === 'player') {
    const f = forecast(b, sel, G.pendingTarget, null);
    html += '<div class="preview-box"><h4>⚔ ' + T('forecast') + '：' + L(sel.name) + ' → ' + L(G.pendingTarget.name) + '</h4>' +
      '<div class="preview-rows">' +
      T('hitChance') + ' <b>' + Math.round(f.hit * 100) + '%</b> · ' + T('dmg') + ' <b>' + f.dmg + '</b> · ' +
      T('critChance') + ' <b>' + Math.round(f.crit * 100) + '%</b><br>' +
      (f.cover ? (lang === 'zh' ? '目标掩体 -' : 'Target cover −') + Math.round(f.cover * 100) + '% ' : '') +
      (f.heightDiff ? (lang === 'zh' ? '高度差 ' : 'Height ') + (f.heightDiff > 0 ? '+' : '') + f.heightDiff + ' ' : '') +
      (f.backstab ? '<b style="color:var(--gold)">🗡 ' + (lang === 'zh' ? '背刺！' : 'Backstab!') + '</b>' : '') +
      '</div><div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn primary" id="btn-confirm-attack" style="flex:1">' + T('attack') + ' ⚔</button>' +
      '<button class="btn" id="btn-cancel-attack">' + T('cancel') + '</button></div></div>';
  }
  // actions
  if (sel && sel.side === 'player' && sel.kind === 'hero' && !sel.acted && b.phase === 'player') {
    html += '<div class="unit-card"><div style="font-weight:800;color:var(--gold)">' + T('skills') +
      ' <span style="color:var(--dim);font-weight:400;font-size:12px">' +
      (lang === 'zh' ? '（点击后在战场上选目标）' : '(then pick a target on the board)') + '</span></div>' +
      '<div class="action-grid">' +
      '<button class="action-btn" id="act-attack"><div class="ab-name">⚔ ' + T('attack') + '</div>' +
      '<div class="ab-desc">' + (lang === 'zh' ? '点击红圈标记的敌人' : 'Click a red-reticle enemy') + '</div></button>' +
      sel.skills.map(s => {
        const cd = sel.cooldowns[s.id] || 0;
        return '<button class="action-btn' + (G.armedSkill === s ? ' armed' : '') + '" data-skill="' + s.id + '"' +
          (cd > 0 ? ' disabled' : '') + '><div class="ab-name">' + s.icon + ' ' + L(s.name) +
          (cd > 0 ? ' <span class="chip red">' + T('cooldown') + ' ' + cd + '</span>' : '') + '</div>' +
          '<div class="ab-desc">' + L(s.desc) + '</div></button>';
      }).join('') + '</div>' +
      '<div style="font-size:12px;color:var(--dim);margin-top:9px">★ ' + L(sel.passive) + '</div></div>';
  }
  // consumables for the selected hero
  if (sel && sel.side === 'player' && sel.kind === 'hero' && !sel.acted && b.phase === 'player') {
    const owned = SHOP_ITEMS.filter(i => (G.save.consumables[i.id] || 0) > 0);
    if (owned.length) {
      html += '<div class="unit-card items-card"><div style="font-weight:800;color:var(--gold)">' + T('items') + '</div>' +
        '<div class="item-row">' + owned.map(i =>
          '<button class="action-btn item-btn" data-item="' + i.id + '" title="' + esc(L(i.desc)) + '">' +
          '<div class="ab-name">' + i.icon + ' ' + L(i.name) + ' ×' + G.save.consumables[i.id] + '</div></button>').join('') +
        '</div></div>';
    }
  }
  // objective & incoming-threat summary (compact, one card)
  {
    const threats = aliveUnits(b, 'enemy').filter(u => u.intent &&
      (u.intent.kind === 'attack' || u.intent.kind === 'skill'));
    const npc = b.units.find(u => u.uid === b.escortUid);
    const npcFull = npc ? T('escort').replace('{name}', L(npc.name)) : objectiveLabel();
    html += '<div class="unit-card objective-card"><b>⚑ ' + T('objective') + '</b> ' + esc(npcFull) +
      (npc && npc.alive ? '<div class="obj-bar"><i style="width:' +
        Math.round(npc.x / (BOARD_W - 1) * 100) + '%"></i></div>' : '') +
      '<div class="intent-line dim">' + (lang === 'zh' ? '敌方意图：' : 'Enemy intent: ') +
      (threats.length
        ? threats.slice(0, 4).map(u => u.intent.icon + ' ' + L(u.name)).join(' · ') +
          (threats.length > 4 ? ' +' + (threats.length - 4) : '')
        : (lang === 'zh' ? '暂无直接威胁' : 'no direct threat yet')) + '</div></div>';
  }
  // terrain of hovered/selected tile
  const focus = G.hover || (sel ? { x: sel.x, y: sel.y } : null);
  if (focus) {
    const t = b.tiles[focus.y][focus.x];
    const terr = TERRAIN[t.terrain];
    html += '<div class="unit-card terrain-box"><b>' + terr.icon + ' ' + L(terr.name) + '</b> (' + focus.x + ',' + focus.y + ') · ' +
      terrainDesc(t.terrain) + (t.objective ? ' <span class="chip gold">⚑ ' + T('objective') + '</span>' : '') + '</div>';
  }
  html += '<div id="battle-log">' + b.log.slice(-60).map(l =>
    '<div class="' + l.cls + '">' + esc(l.text) + '</div>').join('') + '</div>';
  $('#side-panel').innerHTML = html;
  const log = $('#battle-log');
  if (log) log.scrollTop = log.scrollHeight;
  document.querySelectorAll('[data-squad]').forEach(el => el.onclick = () => {
    const u = b.units.find(x => x.uid === +el.dataset.squad);
    if (u && u.alive) { selectUnit(u); renderBattle(); }
  });
  const confirmBtn = $('#btn-confirm-attack');
  if (confirmBtn) confirmBtn.onclick = async () => {
    const attacker = G.selected, target = G.pendingTarget;
    G.pendingTarget = null; G.undoState = null;
    G.busy = true;
    if (G.tutorialStep === 1) { G.tutorialStep = 2; logLine('💡 ' + T('tutorial3'), 'lg-good'); }
    await performAttack(attacker, target, null);
    attacker.acted = true;
    G.busy = false;
    afterHeroAction(attacker);
  };
  const cancelBtn = $('#btn-cancel-attack');
  if (cancelBtn) cancelBtn.onclick = () => { G.pendingTarget = null; renderSidePanel(); };
  const atkBtn = $('#act-attack');
  if (atkBtn) atkBtn.onclick = () => {
    G.armedSkill = null; G.skillHoverTiles = null;
    toast(lang === 'zh' ? '点击红圈标记的敌人进行攻击' : 'Click a red-reticle enemy to attack');
    renderSidePanel();
  };
  document.querySelectorAll('[data-item]').forEach(btn => btn.onclick = () => useItem(btn.dataset.item));
  document.querySelectorAll('[data-skill]').forEach(btn => btn.onclick = async () => {
    const s = sel.skills.find(x => x.id === btn.dataset.skill);
    if (!s) return;
    if (G.armedSkill === s) { G.armedSkill = null; G.skillHoverTiles = null; renderSidePanel(); return; }
    G.armedSkill = s;
    AudioSys.click();
    if (s.shape === 'self' || (s.shape === 'circle' && s.range === 0)) {
      updateSkillPreview({ x: sel.x, y: sel.y });
      renderSidePanel();
      toast(lang === 'zh' ? '再次点击技能或点击战场确认释放' : 'Click the board to confirm');
      // direct confirm on second click handled by board click; also allow immediate:
      G._armedSelf = true;
    } else {
      toast(lang === 'zh' ? '在战场上选择目标（范围 ' + s.range + '）' : 'Pick a target on the board (range ' + s.range + ')');
      renderSidePanel();
    }
  });
}

/* ================= end / settlement ================= */
function checkEnd() {
  const b = G.battle;
  if (!b || b.over) return b && b.over;
  // endless: wave cleared -> next wave
  if (b.mode === 'endless' && aliveUnits(b, 'enemy').length === 0
      && aliveUnits(b, 'player').some(u => u.kind === 'hero')) {
    nextEndlessWave();
    return false;
  }
  const result = checkBattleEnd(b);
  if (result) { settleBattle(); return true; }
  return false;
}
function nextEndlessWave() {
  const b = G.battle;
  b.wave++;
  G.save.stats.bestWave = Math.max(G.save.stats.bestWave, b.wave - 1);
  if (b.wave - 1 >= 5) unlockAchievement('endless_5');
  if (b.wave - 1 >= 10) unlockAchievement('endless_10');
  const bonus = 25 + b.wave * 8;
  G.save.gold += bonus;
  for (const h of aliveUnits(b, 'player')) h.hp = Math.min(h.maxHp, h.hp + 10);
  const pool = ['goblin','skeleton','wolfrider','cultist','orc','gargoyle','troll','darkknight','pyrofiend','frostwraith'];
  const foes = [];
  const count = Math.min(4 + b.wave, 9);
  for (let i = 0; i < count; i++) foes.push(pool[Math.min(pool.length - 1, (b.rng() * (3 + b.wave)) | 0)]);
  placeEnemies(b, foes, 1 + b.wave * 0.07);
  logLine('∞ ' + T('wave') + ' ' + b.wave + ' · +' + bonus + ' ' + T('gold'), 'lg-turn');
  toast('∞ ' + T('wave') + ' ' + b.wave);
  AudioSys.turnStart();
  saveGame(); renderTopbar(); renderBattle();
}
function unlockAchievement(id) {
  if (G.save.achievements.includes(id)) return;
  G.save.achievements.push(id);
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (a) toast('🏆 ' + T('achUnlocked') + '：' + a.icon + ' ' + L(a.name));
  saveGame();
}
function settleBattle() {
  const b = G.battle;
  const victory = b.result === 'victory';
  const lang = G.save.settings.lang;
  if (victory) AudioSys.victory(); else AudioSys.defeat();
  // rewards
  let gold = 0, xp = 0;
  const loot = [];
  if (victory) {
    for (const u of b.units.filter(u => u.side === 'enemy' && !u.alive)) {
      gold += u.gold || 0; xp += u.xp || 0;
    }
    gold = Math.round(gold * (b.difficulty === 'hard' ? 1.3 : b.difficulty === 'easy' ? 0.8 : 1));
    if (b.mode === 'arena') gold += 80;
    if (b.mode === 'daily') gold += 60;
    if (b.objective === 'escort') { gold += 60; unlockAchievement('escort_win'); }
    G.save.gold += gold;
    G.save.stats.wins++;
    G.save.stats.kills += b.stats.kills;
    unlockAchievement('first_win');
    if (b.stats.heroesDown === 0) unlockAchievement('flawless');
    if (b.objective === 'capture') unlockAchievement('capture');
    if (G.save.stats.kills >= 50) unlockAchievement('kills_50');
    if (G.save.stats.kills >= 150) unlockAchievement('kills_150');
    if (G.save.stats.crits >= 10) unlockAchievement('crit_10');
    if (G.save.gold >= 500) unlockAchievement('rich');
    if (b.mode === 'arena') {
      G.save.stats.arenaWins++;
      if (G.save.stats.arenaWins >= 3) unlockAchievement('arena_3');
    }
    if (b.mode === 'daily') { G.save.stats.dailyDone++; unlockAchievement('daily'); }
    if (b.mode === 'endless') G.save.stats.bestWave = Math.max(G.save.stats.bestWave, b.wave);
    if (b.stageId) {
      const stars = starsFor(b);
      G.save.cleared[b.stageId] = Math.max(G.save.cleared[b.stageId] || 0, stars);
      const stage = STAGE_BY_ID[b.stageId];
      if (stage.num === 5) unlockAchievement('campaign_' + stage.chapter);
      if (b.stageId === 'c4s5') unlockAchievement('campaign_all');
    }
    // equipment drop
    const unowned = EQUIPMENT.filter(e => !G.save.inventory.includes(e.id));
    if (unowned.length && b.rng() < 0.65) {
      const item = unowned[(b.rng() * unowned.length) | 0];
      G.save.inventory.push(item.id);
      loot.push(item);
    }
  }
  // XP split among surviving heroes, queue level-ups
  const heroes = b.units.filter(u => u.kind === 'hero');
  const levelUps = [];
  if (victory && xp > 0) {
    const share = Math.max(10, Math.round(xp / Math.max(1, heroes.filter(h => h.alive).length)));
    for (const h of heroes) {
      if (!h.alive) continue;
      const prog = G.save.heroes[h.classId];
      prog.xp += share;
      while (prog.xp >= prog.level * 60 && prog.level < 10) {
        prog.xp -= prog.level * 60;
        prog.level++;
        levelUps.push(h.classId);
        if (prog.level >= 5) unlockAchievement('level_5');
      }
    }
  }
  saveGame(); renderTopbar();
  const mvp = heroes.slice().sort((a, c) => c.damageDealt - a.damageDealt)[0];
  const stars = starsFor(b);
  const next = b.stageId ? STAGES[STAGES.indexOf(STAGE_BY_ID[b.stageId]) + 1] : null;
  showModal(
    '<h2 class="' + (victory ? '' : 'defeat') + '">' + (victory ? '🏆 ' + T('victory') : '☠ ' + T('defeat')) + '</h2>' +
    '<div style="text-align:center;color:var(--muted)">' + esc(L(b.title)) + ' · ' + objectiveLabel() + '</div>' +
    (victory && b.stageId ? '<div class="stars">' + '★'.repeat(stars) + '<span class="off">' + '★'.repeat(3 - stars) + '</span></div>' : '') +
    '<div class="result-grid">' +
      '<div class="result-cell"><div class="v">' + b.turn + '</div><div class="k">' + T('turnsUsed') + '</div></div>' +
      '<div class="result-cell"><div class="v">' + b.stats.kills + '</div><div class="k">' + T('kills') + '</div></div>' +
      '<div class="result-cell"><div class="v">' + (mvp ? mvp.icon + ' ' + Math.round(mvp.damageDealt) : '—') + '</div><div class="k">' + T('mvp') + (mvp ? ' · ' + esc(L(mvp.name)) : '') + '</div></div>' +
      '<div class="result-cell"><div class="v">◉ ' + gold + '</div><div class="k">' + T('goldEarned') + '</div></div>' +
      '<div class="result-cell"><div class="v">' + xp + '</div><div class="k">' + T('xpEarned') + '</div></div>' +
      '<div class="result-cell"><div class="v">' + heroes.filter(h => h.alive).length + '/' + heroes.length + '</div><div class="k">' +
        (lang === 'zh' ? '英雄存活' : 'Heroes standing') + '</div></div>' +
    '</div>' +
    (loot.length ? '<div class="loot-list">' + loot.map(i =>
      '<div>🎁 <span style="color:' + RARITY_COLOR[i.rarity] + '">' + i.icon + ' ' + L(i.name) + '</span> (' + i.rarity + ')</div>').join('') + '</div>' : '') +
    '<div class="loot-list">' + heroes.map(h =>
      '<div>' + h.icon + ' ' + esc(L(h.name)) + ' · ' + (lang === 'zh' ? '伤害' : 'dmg') + ' ' + Math.round(h.damageDealt) +
      ' · ' + T('kills') + ' ' + h.kills + (h.alive ? '' : ' · ☠') + '</div>').join('') + '</div>' +
    '<div class="modal-actions">' +
      (victory && next ? '<button class="btn primary" id="res-next">' + T('nextStage') + ' ' + esc(L(next.name)) + '</button>' : '') +
      '<button class="btn" id="res-replay">' + T('replay') + '</button>' +
      '<button class="btn" id="res-campaign">' + T('toCampaign') + '</button>' +
      '<button class="btn gold" id="res-shop">◉ ' + T('shop') + '</button>' +
      '<button class="btn" id="res-title">' + T('toTitle') + '</button>' +
    '</div>');
  const wire = (id, fn) => { const el = $(id); if (el) el.onclick = () => { closeModal(); fn(); }; };
  wire('#res-next', () => { G.campaignChapter = next.chapter; openDeploy(next, 'campaign'); });
  wire('#res-replay', () => openDeploy(G.deployStage, G.deployMode));
  wire('#res-campaign', () => goScreen('campaign'));
  wire('#res-shop', () => goScreen('shop'));
  wire('#res-title', () => goScreen('title'));
  // level-up boons first, then promotion choices for heroes at level 3+
  const promoQueue = heroes.filter(h => h.alive).map(h => h.classId)
    .filter(id => !G.save.heroes[id].promotion && G.save.heroes[id].level >= PROMOTE_LEVEL);
  if (levelUps.length) setTimeout(() => showLevelUps(levelUps, promoQueue), 900);
  else if (promoQueue.length && victory) setTimeout(() => showPromotions(promoQueue), 900);
}
function showLevelUps(queue, promoQueue) {
  if (!queue.length) { if (promoQueue && promoQueue.length) showPromotions(promoQueue); return; }
  const classId = queue[0];
  const c = CLASS_BY_ID[classId];
  const prog = G.save.heroes[classId];
  AudioSys.levelup();
  const choices = LEVELUP_POOL.slice()
    .sort(() => Math.random() - 0.5).slice(0, 3);
  const prevModal = $('#modal-root').innerHTML;
  showModal('<h2>✦ ' + T('levelUp') + '</h2>' +
    '<div style="text-align:center;color:var(--muted)">' + c.icon + ' ' + L(c.hero) + ' · ' +
    T('level') + ' ' + prog.level + '<br>' + T('chooseBoon').replace('{name}', L(c.hero)) + '</div>' +
    '<div class="levelup-choices">' + choices.map((ch, i) =>
      '<button class="levelup-card" data-boon="' + i + '"><div class="lc-icon">' + ch.icon + '</div>' +
      '<div class="lc-name">' + L(ch.name) + '</div><div class="lc-desc">' + L(ch.desc) + '</div></button>').join('') +
    '</div>');
  document.querySelectorAll('[data-boon]').forEach(btn => btn.onclick = () => {
    const ch = choices[+btn.dataset.boon];
    for (const [k, v] of Object.entries(ch.apply))
      prog.boons[k] = (prog.boons[k] || 0) + v;
    saveGame();
    $('#modal-root').innerHTML = prevModal;
    // re-wire settlement buttons after restoring
    const next = G.battle && G.battle.stageId ? STAGES[STAGES.indexOf(STAGE_BY_ID[G.battle.stageId]) + 1] : null;
    const wire = (id, fn) => { const el = $(id); if (el) el.onclick = () => { closeModal(); fn(); }; };
    if (next) wire('#res-next', () => { G.campaignChapter = next.chapter; openDeploy(next, 'campaign'); });
    wire('#res-replay', () => openDeploy(G.deployStage, G.deployMode));
    wire('#res-campaign', () => goScreen('campaign'));
    wire('#res-shop', () => goScreen('shop'));
    wire('#res-title', () => goScreen('title'));
    if (G.screen === 'shop') renderShop();
    showLevelUps(queue.slice(1), promoQueue);
  });
}

/* ================= promotion & shop economy ================= */
function showPromotions(queue) {
  if (!queue || !queue.length) return;
  const classId = queue[0];
  const c = CLASS_BY_ID[classId];
  const prog = G.save.heroes[classId];
  if (prog.promotion || prog.level < PROMOTE_LEVEL) { showPromotions(queue.slice(1)); return; }
  const lang = G.save.settings.lang;
  AudioSys.levelup();
  const prevModal = $('#modal-root').innerHTML;
  const modText = mods => Object.entries(mods).filter(([, v]) => v)
    .map(([k, v]) => k.toUpperCase() + ' +' + (k === 'crit' || k === 'hit' ? Math.round(v * 100) + '%' : v)).join(' · ');
  showModal('<h2>★ ' + T('promotion') + '</h2>' +
    '<div style="text-align:center;color:var(--muted)">' + c.icon + ' ' + L(c.hero) + ' · ' +
    T('level') + ' ' + prog.level + '<br>' +
    (lang === 'zh' ? '选择一条专精分支（不可更改）：获得属性加成与第五个标志技能。'
                   : 'Choose a specialisation (permanent): stat bonuses and a fifth signature skill.') + '</div>' +
    '<div class="promo-choices">' + PROMOTIONS[classId].map((pr, i) =>
      '<button class="levelup-card promo-card" data-promo="' + i + '">' +
      '<div class="lc-icon">' + pr.icon + '</div><div class="lc-name">' + L(pr.name) + '</div>' +
      '<div class="lc-desc">' + L(pr.desc) + '</div>' +
      '<div class="promo-mods">' + modText(pr.mods) + '</div>' +
      '<div class="lc-desc">' + pr.skill.icon + ' <b>' + L(pr.skill.name) + '</b> — ' + L(pr.skill.desc) + '</div></button>').join('') +
    '</div><div class="modal-actions"><button class="btn" id="promo-later">' +
    (lang === 'zh' ? '稍后再说' : 'Decide later') + '</button></div>');
  const restore = () => {
    $('#modal-root').innerHTML = prevModal;
    const next = G.battle && G.battle.stageId ? STAGES[STAGES.indexOf(STAGE_BY_ID[G.battle.stageId]) + 1] : null;
    const wire = (id, fn) => { const el = $(id); if (el) el.onclick = () => { closeModal(); fn(); }; };
    if (next && G.battle.result === 'victory')
      wire('#res-next', () => { G.campaignChapter = next.chapter; openDeploy(next, 'campaign'); });
    wire('#res-replay', () => openDeploy(G.deployStage, G.deployMode));
    wire('#res-campaign', () => goScreen('campaign'));
    wire('#res-shop', () => goScreen('shop'));
    wire('#res-title', () => goScreen('title'));
    if (G.screen === 'deploy') renderDeploy();
    if (G.screen === 'shop') renderShop();
  };
  document.querySelectorAll('[data-promo]').forEach(btn => btn.onclick = () => {
    const pr = PROMOTIONS[classId][+btn.dataset.promo];
    prog.promotion = pr.id;
    saveGame();
    unlockAchievement('promoted');
    toast('★ ' + L(c.hero) + ' → ' + L(pr.name));
    AudioSys.buff();
    restore();
    showPromotions(queue.slice(1));
  });
  const later = $('#promo-later');
  if (later) later.onclick = () => { restore(); showPromotions(queue.slice(1)); };
}
function spendGold(amount) {
  if (G.save.gold < amount) { toast('◉ ' + T('notEnoughGold')); AudioSys.miss(); return false; }
  G.save.gold -= amount;
  return true;
}
function notePurchase() {
  G.save.stats.purchases = (G.save.stats.purchases || 0) + 1;
  if (G.save.stats.purchases >= 5) unlockAchievement('shopper');
  if (G.save.gold >= 500) unlockAchievement('rich');
  saveGame(); renderTopbar();
}
function buyConsumable(itemId) {
  const item = SHOP_ITEM_BY_ID[itemId];
  if (!item || !spendGold(item.price)) return;
  G.save.consumables[itemId] = (G.save.consumables[itemId] || 0) + 1;
  AudioSys.coin(); notePurchase();
  toast(item.icon + ' ' + L(item.name) + ' ×' + G.save.consumables[itemId]);
  renderShop();
}
function buyEquipment(itemId) {
  const item = EQUIP_BY_ID[itemId];
  if (!item || G.save.inventory.includes(itemId) || !spendGold(EQUIP_PRICE[item.rarity])) return;
  G.save.inventory.push(itemId);
  AudioSys.coin(); notePurchase();
  toast(item.icon + ' ' + L(item.name));
  renderShop();
}
function sellEquipment(itemId) {
  const item = EQUIP_BY_ID[itemId];
  if (!item || !G.save.inventory.includes(itemId)) return;
  const worn = CLASSES.some(c => Object.values(G.save.heroes[c.id].equip).includes(itemId));
  if (worn) { toast(G.save.settings.lang === 'zh' ? '已装备的物品不能出售，先在编成界面卸下' : 'Equipped gear cannot be sold — unequip it on the deploy screen first'); return; }
  G.save.inventory = G.save.inventory.filter(id => id !== itemId);
  const price = Math.floor(EQUIP_PRICE[item.rarity] / 2);
  G.save.gold += price;
  AudioSys.coin(); saveGame(); renderTopbar();
  toast('◉ +' + price + ' ' + T('gold'));
  renderShop();
}
function buyTraining(classId) {
  if (!spendGold(TRAINING_PRICE)) return;
  const prog = G.save.heroes[classId];
  prog.xp += TRAINING_XP;
  const levelUps = [];
  while (prog.xp >= prog.level * 60 && prog.level < 10) {
    prog.xp -= prog.level * 60;
    prog.level++;
    levelUps.push(classId);
    if (prog.level >= 5) unlockAchievement('level_5');
  }
  AudioSys.coin(); notePurchase();
  toast('✦ ' + L(CLASS_BY_ID[classId].hero) + ' +' + TRAINING_XP + ' XP');
  renderShop();
  const promoQueue = !prog.promotion && prog.level >= PROMOTE_LEVEL ? [classId] : [];
  if (levelUps.length) setTimeout(() => showLevelUps(levelUps, promoQueue), 350);
  else if (promoQueue.length) setTimeout(() => showPromotions(promoQueue), 350);
}

/* ================= shot seeds (deterministic screenshots) ================= */
function setupShot(shot) {
  G.shotMode = shot;
  const squad = ['knight','sword','archer','mage','cleric','rogue'];
  if (shot === 'title') { goScreen('title'); return; }
  if (shot === 'campaign') {
    // show a mid-progress campaign
    for (const s of STAGES.slice(0, 7)) G.save.cleared[s.id] = 2 + (s.num % 2);
    G.campaignChapter = 2; G.campaignStage = 'c2s3';
    G.save.gold = 340;
    goScreen('campaign');
    return;
  }
  // battle / skill: staged mid-battle on chapter 1 stage 3 map
  const stage = STAGE_BY_ID['c1s3'];
  G.deployStage = stage; G.deployMode = 'campaign'; G.squad = squad;
  G.save.gold = 340;
  G.save.heroes.knight.level = 4; G.save.heroes.knight.promotion = 'paladin';
  G.battle = createBattle({
    mode:'campaign', stageId: stage.id, theme:'plains', seed: stage.seed,
    title:{ en:'1-3 · Bridge of Spears', zh:'1-3 · 长矛之桥' },
    objective:'escort', weather:'rain', difficulty:'normal',
    escort: STAGE_BY_ID['c1s2'].escort,
    squad, foes: stage.foes, scale: 1.05, save: G.save,
  });
  const b = G.battle;
  b.turn = 4;
  // hand-place a readable mid-battle: heroes advanced, foes across the river
  const heroPos = { knight:[5,5], sword:[6,4], archer:[4,3], mage:[4,6], cleric:[3,5], rogue:[6,7] };
  const foePos = [[9,4],[10,6],[11,3],[11,7],[8,5],[9,8],[12,5]];
  let fi = 0;
  for (const u of b.units) {
    if (u.kind === 'hero' && heroPos[u.classId]) { u.x = heroPos[u.classId][0]; u.y = heroPos[u.classId][1]; }
    if (u.side === 'enemy' && foePos[fi]) { u.x = foePos[fi][0]; u.y = foePos[fi][1]; fi++; }
  }
  // some wear and statuses for information density
  const byClass = id => b.units.find(u => u.classId === id);
  byClass('knight').hp -= 9; applyStatus(byClass('knight'), 'shield', 2, 10);
  byClass('sword').hp -= 6;
  const orc = b.units.find(u => u.enemyId === 'orc');
  if (orc) { orc.hp -= 14; applyStatus(orc, 'marked', 2); }
  const gob = b.units.find(u => u.enemyId === 'goblin');
  if (gob) applyStatus(gob, 'burn', 2);
  const npc = b.units.find(u => u.kind === 'npc');
  if (npc) { npc.x = 4; npc.y = 4; }
  refreshIntents(b);
  goScreen('battle');
  logLine('— ' + T('turn') + ' 4 —', 'lg-turn');
  logLine(L(byClass('archer').name) + ' → ' + L(orc.name) + ' · -11');
  logLine('♪ ' + objectiveLabel(), 'lg-good');
  if (shot === 'skill') {
    const mage = byClass('mage');
    // move mage into fireball range of a cluster
    mage.x = 6; mage.y = 5;
    selectUnit(mage);
    G.armedSkill = mage.skills[0]; // Fireball
    updateSkillPreview({ x: 9, y: 5 });
    floater(orc, '-14 🔥', 'crit');
    const gob2 = b.units.filter(u => u.enemyId === 'goblin')[1];
    if (gob2) floater(gob2, '-9', 'dmg');
    Render.burst(9 * TILE + TILE / 2, 5 * TILE + TILE / 2, '#ff9a4d', 30, 3);
    Render.ring(9 * TILE + TILE / 2, 5 * TILE + TILE / 2, '#ffb27a');
  } else {
    const knight = byClass('knight');
    // bring an enemy into the knight's attack range for the reticle
    const near = b.units.find(u => u.enemyId === 'goblin');
    if (near) { near.x = knight.x + 1; near.y = knight.y; }
    selectUnit(knight);
    G.hover = { x: knight.x, y: knight.y - 2 };
  }
  renderBattle();
  startBoardLoop();
}

/* ================= boot ================= */
window.addEventListener('DOMContentLoaded', () => {
  applySettings();
  bindBoardInput();
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) setupShot(shot);
  else goScreen('title');
  document.addEventListener('pointerdown', () => {
    AudioSys.ensure();
    if (G.save.settings.music) AudioSys.startMusic();
  }, { once: true });
});
