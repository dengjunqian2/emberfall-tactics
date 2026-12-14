// Emberfall Tactics — screens: title, campaign map, deployment, codex,
// achievements, settings, help, and the battle side panel / modals.
'use strict';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function L(obj) { return obj ? (obj[G.save.settings.lang] || obj.en) : ''; }
function T(k) { return STR[G.save.settings.lang][k] || STR.en[k] || k; }

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  $('#toast-root').appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function showModal(html) {
  $('#modal-root').innerHTML = '<div class="modal-back"><div class="modal">' + html + '</div></div>';
}
function closeModal() { $('#modal-root').innerHTML = ''; }

function renderTopbar() {
  const s = G.save;
  const nav = [
    ['title', '⌂ ' + T('toTitle')], ['campaign', T('campaign')], ['shop', '◉ ' + T('shop')],
    ['codex', T('codex')],
    ['achievements', T('achievements')], ['settings', T('settings')], ['help', T('help')],
  ];
  $('#topnav').innerHTML = nav.map(([id, label]) =>
    '<button class="nav-btn' + (G.screen === id ? ' active' : '') + '" data-nav="' + id + '">' + label + '</button>').join('');
  document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { AudioSys.click(); goScreen(b.dataset.nav); });
  const stars = Object.values(s.cleared).reduce((a, b) => a + b, 0);
  $('#topmeta').innerHTML =
    '<span>◉ <b>' + s.gold + '</b> ' + T('gold') + '</span>' +
    '<span>★ <b>' + stars + '</b>/60</span>' +
    '<span>🏆 <b>' + s.stats.wins + '</b> ' + T('wins') + '</span>';
  $('#brand-sub').textContent = s.settings.lang === 'zh' ? 'EMBERFALL TACTICS' : '余烬战棋';
}

function goScreen(name) {
  G.screen = name;
  for (const id of ['title','campaign','deploy','battle','shop','codex','achievements','settings','help'])
    $('#screen-' + id).classList.toggle('hidden', id !== name);
  closeModal();
  renderTopbar();
  if (name === 'title') renderTitle();
  if (name === 'campaign') renderCampaign();
  if (name === 'shop') renderShop();
  if (name === 'codex') renderCodex();
  if (name === 'achievements') renderAchievements();
  if (name === 'settings') renderSettings();
  if (name === 'help') renderHelp();
  window.scrollTo(0, 0);
}

/* ================= title ================= */
function renderTitle() {
  const s = G.save;
  const clearedCount = Object.keys(s.cleared).length;
  $('#screen-title').innerHTML =
    '<div class="title-stage"><canvas id="title-canvas" width="1252" height="560"></canvas>' +
    '<div class="title-overlay">' +
      '<div class="title-name">EMBERFALL</div>' +
      '<div class="title-zh">余 烬 战 棋</div>' +
      '<div class="title-tag">' + T('tagline') + '</div>' +
      '<div class="title-menu">' +
        '<button class="btn primary" id="m-continue">' + T('continue') + ' · ' + clearedCount + '/20</button>' +
        '<button class="btn" id="m-campaign">♜ ' + T('campaign') + '</button>' +
        '<button class="btn" id="m-skirmish">⚔ ' + T('skirmish') + '</button>' +
        '<button class="btn" id="m-endless">∞ ' + T('endless') + '</button>' +
        '<button class="btn" id="m-daily">☀ ' + T('daily') + '</button>' +
        '<button class="btn" id="m-arena">◎ ' + T('arena') + '</button>' +
        '<button class="btn" id="m-codex">▦ ' + T('codex') + '</button>' +
        '<button class="btn" id="m-ach">🏆 ' + T('achievements') + ' ' + s.achievements.length + '/' + ACHIEVEMENTS.length + '</button>' +
        '<button class="btn" id="m-settings">⚙ ' + T('settings') + '</button>' +
        '<button class="btn" id="m-help">? ' + T('help') + '</button>' +
      '</div>' +
      '<div class="title-stats">' +
        '<span class="chip gold">8 ' + T('codexHeroes') + ' · 16 ' + (s.settings.lang === 'zh' ? '专精分支' : 'specialisations') + ' · 18 ' + T('codexEnemies') + '</span>' +
        '<span class="chip blue">20 ' + (s.settings.lang === 'zh' ? '战役关卡 · 4 护送' : 'campaign stages · 4 escort') + '</span>' +
        '<span class="chip green">5 ' + (s.settings.lang === 'zh' ? '模式' : 'modes') + ' · ◉ ' + T('shop') + '</span>' +
        '<span class="chip purple">16 ' + T('codexTerrain') + ' · 24 ' + T('codexGear') + '</span>' +
        '<span class="chip">◉ ' + s.gold + ' ' + T('gold') + ' · ' + T('bestWave') + ' ' + s.stats.bestWave + '</span>' +
      '</div>' +
    '</div></div>' +
    '<div class="title-foot">' + (s.settings.lang === 'zh'
      ? '键盘：WASD/方向键移动光标 · 空格确认 · Tab 切换英雄 · E 结束回合 · Esc 取消　|　离线可玩，无网络请求'
      : 'Keys: WASD/arrows move cursor · Space confirm · Tab next hero · E end turn · Esc cancel　|　Plays fully offline') + '</div>';
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = () => { AudioSys.ensure(); AudioSys.click(); AudioSys.startMusic(); fn(); }; };
  on('#m-continue', () => openDeploy(nextStage() || STAGES[0], 'campaign'));
  on('#m-campaign', () => goScreen('campaign'));
  on('#m-skirmish', () => openDeploy(null, 'skirmish'));
  on('#m-endless', () => openDeploy(null, 'endless'));
  on('#m-daily', () => openDeploy(null, 'daily'));
  on('#m-arena', () => openDeploy(null, 'arena'));
  on('#m-codex', () => goScreen('codex'));
  on('#m-ach', () => goScreen('achievements'));
  on('#m-settings', () => goScreen('settings'));
  on('#m-help', () => goScreen('help'));
  startTitleAnim();
}
let titleAnimId = null;
function startTitleAnim() {
  cancelAnimationFrame(titleAnimId);
  const cv = $('#title-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const t0 = performance.now();
  const frame = now => {
    if (G.screen !== 'title' || !document.body.contains(cv)) return;
    Render.drawTitleBackdrop(ctx, cv.width, cv.height, (now - t0) / 1000);
    titleAnimId = requestAnimationFrame(frame);
  };
  titleAnimId = requestAnimationFrame(frame);
}
function nextStage() {
  return STAGES.find(s => !G.save.cleared[s.id]) || null;
}
function stageUnlocked(stage) {
  const idx = STAGES.indexOf(stage);
  return idx === 0 || !!G.save.cleared[STAGES[idx - 1].id] || !!G.save.cleared[stage.id];
}

/* ================= campaign ================= */
function renderCampaign() {
  const ch = G.campaignChapter || 1;
  const chapter = CHAPTERS[ch - 1];
  const stages = STAGES.filter(s => s.chapter === ch);
  const pos = [[9,68],[27,38],[46,62],[66,34],[87,55]];
  let html = '<h1 class="page-title">' + T('campaign') + '</h1>' +
    '<div class="page-sub">' + (G.save.settings.lang === 'zh'
      ? '4 章 × 5 关。星级：通关 1 星 · 无伤亡 +1 · 8 回合内 +1。'
      : '4 chapters × 5 stages. Stars: clear +1 · no hero down +1 · within 8 turns +1.') + '</div>';
  html += '<div class="chapter-tabs">' + CHAPTERS.map(c => {
    const done = STAGES.filter(s => s.chapter === c.id && G.save.cleared[s.id]).length;
    return '<button class="chapter-tab' + (c.id === ch ? ' active' : '') + '" data-ch="' + c.id + '">' +
      '<div class="ct-name">' + L(c.name) + '</div><div class="ct-sub">' + L(c.sub) + ' · ' + done + '/5</div></button>';
  }).join('') + '</div>';
  html += '<div class="campaign-map" style="background:linear-gradient(160deg,' + chapter.palette.sky + ',#14100d)">' +
    '<canvas id="campaign-canvas" width="1252" height="430"></canvas>';
  stages.forEach((s, i) => {
    const unlocked = stageUnlocked(s);
    const stars = G.save.cleared[s.id] || 0;
    const boss = s.objective === 'boss';
    html += '<button class="node' + (boss ? ' boss' : '') + (unlocked ? '' : ' locked') + (stars ? ' cleared' : '') +
      '" style="left:' + pos[i][0] + '%;top:' + pos[i][1] + '%" data-stage="' + s.id + '">' +
      (unlocked ? (boss ? '♔' : s.num) : '🔒') +
      '<span class="node-stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</span>' +
      '<span class="node-label">' + L(s.name) + '</span></button>';
  });
  html += '</div>';
  const sel = G.campaignStage && STAGE_BY_ID[G.campaignStage] && STAGE_BY_ID[G.campaignStage].chapter === ch
    ? STAGE_BY_ID[G.campaignStage] : stages.find(s => stageUnlocked(s) && !G.save.cleared[s.id]) || stages[0];
  G.campaignStage = sel.id;
  const foeNames = [...new Set(sel.foes)].map(id => ENEMY_BY_ID[id].icon + ' ' + L(ENEMY_BY_ID[id].name)).join(' · ');
  html += '<div class="panel campaign-detail"><div class="grow">' +
    '<div style="font-size:19px;font-weight:800;color:var(--gold)">' + sel.chapter + '-' + sel.num + ' · ' + L(sel.name) +
    ' <span class="chip gold">' + objectiveText(sel) + '</span> <span class="chip blue">' +
    WEATHER[sel.weather].icon + ' ' + L(WEATHER[sel.weather].name) + '</span></div>' +
    '<p style="color:var(--muted);margin-top:6px;line-height:1.65">' + L(sel.brief) + '</p>' +
    '<p style="color:var(--dim);font-size:13px;margin-top:4px">' + foeNames + '</p></div>' +
    '<button class="btn primary" id="camp-deploy" style="font-size:16px;padding:13px 26px">' + T('deploy') + ' ▶</button></div>';
  $('#screen-campaign').innerHTML = html;
  document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => {
    G.campaignChapter = +b.dataset.ch; G.campaignStage = null; AudioSys.click(); renderCampaign();
  });
  document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => {
    const s = STAGE_BY_ID[b.dataset.stage];
    if (!stageUnlocked(s)) { toast(G.save.settings.lang === 'zh' ? '先通关前一关解锁' : 'Clear the previous stage to unlock'); return; }
    G.campaignStage = s.id; AudioSys.select(); renderCampaign();
  });
  $('#camp-deploy').onclick = () => { AudioSys.click(); openDeploy(sel, 'campaign'); };
  drawCampaignPath(chapter);
}
function drawCampaignPath(chapter) {
  const cv = $('#campaign-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const rng = makeRng(chapter.id * 999 + 5);
  // scattered themed silhouettes
  ctx.fillStyle = 'rgba(255,255,255,0.028)';
  for (let i = 0; i < 30; i++) {
    const x = rng() * cv.width, y = rng() * cv.height, r = 10 + rng() * 30;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const pos = [[9,68],[27,38],[46,62],[66,34],[87,55]];
  ctx.strokeStyle = 'rgba(232,179,75,0.65)'; ctx.lineWidth = 3.5; ctx.setLineDash([9, 8]);
  ctx.beginPath();
  pos.forEach(([px, py], i) => {
    const x = px / 100 * cv.width, y = py / 100 * cv.height;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const [qx, qy] = pos[i - 1];
      ctx.quadraticCurveTo((qx + px) / 200 * cv.width, Math.min(qy, py) / 100 * cv.height - 46, x, y);
    }
  });
  ctx.stroke(); ctx.setLineDash([]);
  ctx.font = '26px sans-serif';
  const icons = { plains:'♣', forest:'♣', snow:'❄', lava:'♨' };
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.24 + rng() * 0.3;
    ctx.fillText(icons[chapter.theme] || '♣', rng() * cv.width, 30 + rng() * (cv.height - 40));
  }
  ctx.globalAlpha = 1;
}
function objectiveText(sel) {
  if (sel.objective === 'hold') return T('hold').replace('{n}', sel.holdTurns || 6);
  if (sel.objective === 'escort' && sel.escort)
    return T('escort').replace('{name}', L(sel.escort.name));
  return T(sel.objective);
}

/* ================= deploy ================= */
function openDeploy(stage, mode) {
  G.deployStage = stage; G.deployMode = mode;
  if (!G.squad || !G.squad.length) G.squad = ['knight','sword','archer','mage','cleric','rogue'];
  goScreen('deploy');
  renderDeploy();
}
function modeBriefing() {
  const lang = G.save.settings.lang;
  if (G.deployMode === 'campaign' && G.deployStage) {
    const s = G.deployStage;
    return { title: s.chapter + '-' + s.num + ' · ' + L(s.name), brief: L(s.brief),
      foes: s.foes, weather: s.weather, objective: objectiveText(s), theme: CHAPTERS[s.chapter - 1].theme };
  }
  const dailySeed = hashSeed(new Date().toISOString().slice(0, 10));
  const table = {
    skirmish: { title: T('skirmish'), theme:'plains', weather:'clear', objective:T('rout'),
      brief: lang === 'zh' ? '随机地图与敌军，种子可复现。' : 'Random map and warband from a reproducible seed.',
      foes:['orc','goblin','cultist','wolfrider','shaman','skelarcher'] },
    endless: { title: T('endless'), theme:'forest', weather:'fog', objective:T('hold').replace('{n}','∞'),
      brief: lang === 'zh' ? '波次递增，击退一波得金币与治疗。坚持越久奖励越丰厚。' : 'Escalating waves; gold and healing between waves. Survive as long as you can.',
      foes:['goblin','skeleton','wolfrider','cultist','orc'] },
    daily: { title: T('daily') + ' · ' + new Date().toISOString().slice(0, 10), theme:'snow', weather:'snow', objective:T('rout'),
      brief: (lang === 'zh' ? '今日种子 ' : 'Today\'s seed ') + dailySeed + (lang === 'zh' ? '，所有人同一张图。' : ' — same map for everyone today.'),
      foes:['frostwraith','wolfrider','darkknight','shaman','skelarcher','skeleton'] },
    arena: { title: T('arena'), theme:'lava', weather:'clear', objective:T('boss'),
      brief: lang === 'zh' ? '擂台对决：击败守擂的暗黑骑士与他的卫队，赢取奖金。' : 'Arena bout: fell the reigning Dark Knight and his guard for prize gold.',
      foes:['darkknight','pyrofiend','cultist','gargoyle'] },
  };
  return table[G.deployMode] || table.skirmish;
}
function renderDeploy() {
  const info = modeBriefing();
  const lang = G.save.settings.lang;
  const foeCounts = {};
  info.foes.forEach(id => foeCounts[id] = (foeCounts[id] || 0) + 1);
  let html = '<h1 class="page-title">' + esc(info.title) + '</h1><div class="page-sub">' + T('selectHeroes') +
    ' · <b style="color:var(--gold)">' + G.squad.length + '/6 ' + T('selected') + '</b> · ' +
    (lang === 'zh' ? '点击装备槽轮换装备' : 'Click an equipment slot to cycle gear') + '</div>';
  html += '<div class="briefing">' +
    '<div class="panel"><h3>' + T('briefing') + '</h3><p>' + esc(info.brief) + '</p>' +
    '<p style="margin-top:6px"><span class="chip gold">⚑ ' + esc(info.objective) + '</span> ' +
    '<span class="chip blue">' + WEATHER[info.weather].icon + ' ' + L(WEATHER[info.weather].name) + ' ' + T('weather') + '</span></p></div>' +
    '<div class="panel"><h3>' + T('enemiesSeen') + '</h3><ul>' +
    Object.entries(foeCounts).map(([id, n]) => {
      const e = ENEMY_BY_ID[id];
      return '<li>' + e.icon + ' ' + L(e.name) + ' ×' + n + ' · HP ' + e.hp + ' · ' + T('atk') + ' ' + e.atk + '</li>';
    }).join('') + '</ul></div>' +
    '<div class="panel"><h3>' + T('terrainNotes') + '</h3><p>' +
    (lang === 'zh'
      ? '森林/废墟提供掩体（命中 -20%/-35%）；高地命中与伤害 +；河流不可通行，走桥梁；村庄每回合回血；沼泽与余烬地持续掉血。'
      : 'Forest/ruins grant cover (−20%/−35% hit); high ground boosts hit & damage; rivers need bridges; villages heal; swamp & ember ground burn.')
    + '</p></div></div>';
  html += '<div class="deploy-grid">';
  for (const c of CLASSES) {
    const prog = G.save.heroes[c.id];
    const picked = G.squad.includes(c.id);
    const preview = makeHero(c.id, G.save, 0, 0);
    html += '<div class="hero-card' + (picked ? ' picked' : '') + '" data-hero="' + c.id + '">' +
      (picked ? '<span class="pick-badge">✓ ' + T('selected') + '</span>' : '') +
      '<div class="hero-head"><div class="hero-badge" style="background:' + c.color + '">' + c.icon + '</div>' +
      '<div><div class="hero-name">' + L(c.hero) + '</div><div class="hero-class">' + L(c.name) +
      ' · ' + T('level') + ' ' + prog.level + ' · XP ' + prog.xp + '/' + (prog.level * 60) + '</div></div></div>' +
      '<div class="stat-rows">' +
      '<span>' + T('hp') + ' <b>' + preview.maxHp + '</b></span><span>' + T('atk') + ' <b>' + preview.atk + '</b></span>' +
      '<span>' + T('def') + ' <b>' + preview.def + '</b></span><span>' + T('mov') + ' <b>' + preview.mov + '</b></span>' +
      '<span>' + T('rng') + ' <b>' + preview.rng + '</b></span><span>' + T('crit') + ' <b>' + Math.round(preview.crit * 100) + '%</b></span></div>' +
      '<div class="skill-line">' + preview.skills.map(s => s.icon + ' ' + L(s.name)).join(' · ') + '<br>' +
      '<span style="color:var(--gold)">★</span> ' + L(c.passive) + '</div>' +
      (prog.promotion
        ? '<div class="promo-line">★ ' + L(promotionOf(c.id, prog.promotion).name) + '</div>'
        : prog.level >= PROMOTE_LEVEL
          ? '<button class="btn small gold promo-btn" data-promote="' + c.id + '">★ ' + T('promote') + ' (' +
            (lang === 'zh' ? '二选一专精' : 'choose a specialisation') + ')</button>'
          : '<div class="promo-line dim">★ ' + T('promotion') + ' · ' + T('level') + ' ' + PROMOTE_LEVEL +
            (lang === 'zh' ? ' 解锁' : ' unlocks') + '</div>') +
      '<div class="equip-row">' + ['weapon','armor','trinket'].map(slot => {
        const item = EQUIP_BY_ID[prog.equip[slot]];
        return '<button class="equip-slot" data-equip="' + c.id + ':' + slot + '" title="' + slot + '">' +
          (item ? item.icon + ' ' + L(item.name) : '— ' + slot + ' —') + '</button>';
      }).join('') + '</div></div>';
  }
  html += '</div>';
  html += '<div class="deploy-bar"><button class="btn" id="deploy-back">' + T('back') + '</button>' +
    '<button class="btn gold" id="deploy-shop">◉ ' + T('shop') + ' · ' + G.save.gold + ' ' + T('gold') + '</button>' +
    '<span style="color:var(--muted)">' + T('difficulty') + '：</span><span class="seg" id="diff-seg">' +
    ['easy','normal','hard'].map(d => '<button data-diff="' + d + '"' +
      (G.save.settings.difficulty === d ? ' class="on"' : '') + '>' + T(d) + '</button>').join('') + '</span>' +
    '<span style="flex:1"></span>' +
    '<button class="btn primary" id="deploy-start" style="font-size:17px;padding:13px 34px"' +
    (G.squad.length < 1 ? ' disabled' : '') + '>' + T('startBattle') + '</button></div>';
  $('#screen-deploy').innerHTML = html;
  document.querySelectorAll('[data-promote]').forEach(btn => btn.onclick = e => {
    e.stopPropagation(); AudioSys.click(); showPromotions([btn.dataset.promote]);
  });
  const shopBtn = $('#deploy-shop');
  if (shopBtn) shopBtn.onclick = () => goScreen('shop');
  document.querySelectorAll('[data-hero]').forEach(card => card.onclick = e => {
    if (e.target.closest('[data-equip]') || e.target.closest('[data-promote]')) return;
    const id = card.dataset.hero;
    if (G.squad.includes(id)) G.squad = G.squad.filter(x => x !== id);
    else if (G.squad.length < 6) G.squad.push(id);
    else { toast(lang === 'zh' ? '最多 6 名英雄' : 'At most 6 heroes'); return; }
    AudioSys.select(); renderDeploy();
  });
  document.querySelectorAll('[data-equip]').forEach(btn => btn.onclick = e => {
    e.stopPropagation();
    const [classId, slot] = btn.dataset.equip.split(':');
    cycleEquip(classId, slot);
    AudioSys.click(); renderDeploy();
  });
  document.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => {
    G.save.settings.difficulty = b.dataset.diff; saveGame(); renderDeploy();
  });
  $('#deploy-back').onclick = () => goScreen(G.deployMode === 'campaign' ? 'campaign' : 'title');
  $('#deploy-start').onclick = () => { AudioSys.ensure(); startBattleFromDeploy(); };
}
function cycleEquip(classId, slot) {
  const owned = G.save.inventory.filter(id => EQUIP_BY_ID[id] && EQUIP_BY_ID[id].slot === slot);
  const cur = G.save.heroes[classId].equip[slot];
  const options = [null, ...owned];
  const next = options[(options.indexOf(cur) + 1) % options.length];
  // an item can only be worn by one hero
  if (next) for (const c of CLASSES)
    if (c.id !== classId && G.save.heroes[c.id].equip[slot] === next)
      G.save.heroes[c.id].equip[slot] = null;
  G.save.heroes[classId].equip[slot] = next;
  saveGame();
}

/* ================= codex ================= */
function renderCodex() {
  const tab = G.codexTab || 'heroes';
  const lang = G.save.settings.lang;
  let html = '<h1 class="page-title">' + T('codex') + '</h1><div class="page-sub">' +
    (lang === 'zh' ? '8 职业 · 16 转职分支 · 18 敌人（各带主动技能）· 16 地形 · 24 装备 · 12 状态'
                   : '8 classes · 16 specialisations · 18 enemies with active skills · 16 terrain · 24 items · 12 statuses') + '</div>';
  html += '<div class="codex-tabs">' + [['heroes',T('codexHeroes')],['enemies',T('codexEnemies')],
    ['terrain',T('codexTerrain')],['gear',T('codexGear')],['status', lang === 'zh' ? '状态效果' : 'Statuses']]
    .map(([id, label]) => '<button class="btn small' + (tab === id ? ' gold' : '') + '" data-codex="' + id + '">' + label + '</button>').join('') + '</div>';
  html += '<div class="codex-grid">';
  if (tab === 'heroes') {
    for (const c of CLASSES) {
      html += '<div class="codex-card"><div class="hero-head"><div class="hero-badge" style="background:' + c.color + '">' + c.icon + '</div>' +
        '<div><div class="hero-name">' + L(c.hero) + '</div><div class="hero-class">' + L(c.name) + ' · HP ' + c.hp +
        ' · ' + T('atk') + ' ' + c.atk + ' · ' + T('def') + ' ' + c.def + ' · ' + T('mov') + ' ' + c.mov + ' · ' + T('rng') + ' ' + c.rng + '</div></div></div>' +
        '<p>' + L(c.desc) + '</p><p><span style="color:var(--gold)">★</span> ' + L(c.passive) + '</p>' +
        c.skills.map(s => '<p>' + s.icon + ' <b style="color:var(--ink)">' + L(s.name) + '</b> (' + T('cooldown') + ' ' + s.cd + ') — ' + L(s.desc) + '</p>').join('') +
        PROMOTIONS[c.id].map(pr => '<p><span style="color:var(--gold)">★ ' + T('promotion') + ':</span> ' + pr.icon +
          ' <b style="color:var(--ink)">' + L(pr.name) + '</b> — ' + L(pr.desc) + ' ' +
          pr.skill.icon + ' ' + L(pr.skill.name) + '</p>').join('') + '</div>';
    }
  } else if (tab === 'enemies') {
    for (const e of ENEMIES) {
      const seen = G.save.seenEnemies.includes(e.id) || !e.boss;
      html += '<div class="codex-card' + (seen ? '' : ' locked') + '"><div class="hero-head">' +
        '<div class="hero-badge" style="background:' + e.color + '">' + (seen ? e.icon : '?') + '</div>' +
        '<div><div class="hero-name">' + (seen ? L(e.name) : '???') + (e.boss ? ' <span class="chip red">BOSS</span>' : '') + '</div>' +
        '<div class="hero-class">HP ' + e.hp + ' · ' + T('atk') + ' ' + e.atk + ' · ' + T('def') + ' ' + e.def +
        ' · ' + T('mov') + ' ' + e.mov + ' · ' + T('rng') + ' ' + e.rng + '</div></div></div>' +
        '<p>' + (seen ? L(e.desc) : (lang === 'zh' ? '尚未遭遇。' : 'Not yet encountered.')) + '</p>' +
        (seen ? (ENEMY_SKILLS[e.id] || []).map(sk => '<p>' + sk.icon + ' <b style="color:#cdb2ee">' +
          L(sk.name) + '</b> (' + T('cooldown') + ' ' + sk.cd + ') — ' + L(sk.desc) + '</p>').join('') : '') + '</div>';
    }
  } else if (tab === 'terrain') {
    for (const id of TERRAIN_ORDER) {
      const t = TERRAIN[id];
      html += '<div class="codex-card"><div class="hero-head"><div class="hero-badge" style="background:' + t.color + '">' + t.icon + '</div>' +
        '<div><div class="hero-name">' + L(t.name) + '</div><div class="hero-class">' +
        (t.cost >= 90 ? (lang === 'zh' ? '不可通行' : 'Impassable') : T('mov') + ' ' + t.cost) +
        ' · ' + (lang === 'zh' ? '掩体' : 'Cover') + ' ' + Math.round(t.cover * 100) + '% · ' +
        (lang === 'zh' ? '高度' : 'Height') + ' ' + t.height + '</div></div></div>' +
        '<p>' + terrainDesc(id) + '</p></div>';
    }
  } else if (tab === 'gear') {
    for (const item of EQUIPMENT) {
      const owned = G.save.inventory.includes(item.id);
      html += '<div class="codex-card' + (owned ? '' : ' locked') + '"><div class="hero-head">' +
        '<div class="hero-badge" style="background:#3a2c1e">' + item.icon + '</div>' +
        '<div><div class="hero-name" style="color:' + RARITY_COLOR[item.rarity] + '">' + L(item.name) + '</div>' +
        '<div class="hero-class">' + item.slot + ' · ' + item.rarity + ' · ◉ ' + EQUIP_PRICE[item.rarity] +
        (owned ? ' · ✓ ' + T('owned') : '') + '</div></div></div>' +
        '<p>' + Object.entries(item.mods).map(([k, v]) =>
          k.toUpperCase() + ' +' + (k === 'crit' || k === 'hit' ? Math.round(v * 100) + '%' : v)).join(' · ') + '</p></div>';
    }
  } else {
    for (const [id, s] of Object.entries(STATUS)) {
      html += '<div class="codex-card"><div class="hero-head"><div class="hero-badge" style="background:#3a2c4a">' + s.icon + '</div>' +
        '<div class="hero-name">' + L(s.name) + '</div></div><p>' + L(s.desc) + '</p></div>';
    }
  }
  html += '</div>';
  $('#screen-codex').innerHTML = html;
  document.querySelectorAll('[data-codex]').forEach(b => b.onclick = () => { G.codexTab = b.dataset.codex; renderCodex(); });
}
function terrainDesc(id) {
  const zh = G.save.settings.lang === 'zh';
  const d = {
    plain: zh ? '开阔地带，无修正。' : 'Open ground, no modifiers.',
    road: zh ? '快速行军的道路。' : 'A marching road.',
    forest: zh ? '掩体 20%，闪避 +10%，移动耗 2。' : '20% cover, +10% dodge, costs 2 to enter.',
    hill: zh ? '高度 1：命中与伤害加成，移动耗 2。' : 'Height 1: hit and damage bonus, costs 2.',
    mountain: zh ? '高度 2：强力高地优势，移动耗 3。' : 'Height 2: commanding ground, costs 3.',
    river: zh ? '不可通行（飞行单位除外）。' : 'Impassable except to flyers.',
    bridge: zh ? '跨河通道，无掩体——小心集火。' : 'River crossing with no cover — mind the crossfire.',
    ruins: zh ? '高掩体 35%，移动耗 2。' : 'Heavy cover 35%, costs 2.',
    wall: zh ? '不可通行；相邻单位获得掩体。' : 'Impassable; shelters adjacent units.',
    swamp: zh ? '移动耗 3，每回合 2 点毒伤。' : 'Costs 3; 2 poison damage per turn.',
    village: zh ? '掩体 25%，每回合恢复 6 点生命。' : '25% cover; restores 6 HP per turn.',
    lava: zh ? '不可通行，灼热逼人。' : 'Impassable molten rock.',
    snow: zh ? '移动耗 2。' : 'Costs 2 to trudge through.',
    ice: zh ? '滑溜但快速。' : 'Slippery but fast.',
    ember: zh ? '移动耗 2，每回合 3 点火焰伤害。' : 'Costs 2; 3 fire damage per turn.',
    chest: zh ? '站上去打开，获得金币与装备。' : 'Step on it for gold and gear.',
  };
  return d[id] || '';
}

/* ================= achievements / settings / help ================= */
function renderAchievements() {
  const lang = G.save.settings.lang;
  let html = '<h1 class="page-title">' + T('achievements') + ' <span style="font-size:16px;color:var(--muted)">' +
    G.save.achievements.length + '/' + ACHIEVEMENTS.length + '</span></h1><div class="page-sub">' +
    (lang === 'zh' ? '累计击杀 ' : 'Total kills ') + G.save.stats.kills + ' · ' + T('arenaWins') + ' ' +
    G.save.stats.arenaWins + ' · ' + T('bestWave') + ' ' + G.save.stats.bestWave + '</div><div class="ach-grid">';
  for (const a of ACHIEVEMENTS) {
    const got = G.save.achievements.includes(a.id);
    html += '<div class="ach-card ' + (got ? 'unlocked' : 'locked') + '"><div class="ach-icon">' + (got ? a.icon : '🔒') + '</div>' +
      '<div><div class="ach-name">' + L(a.name) + '</div><div class="ach-desc">' + L(a.desc) + '</div></div></div>';
  }
  html += '</div>';
  $('#screen-achievements').innerHTML = html;
}
function renderSettings() {
  const s = G.save.settings;
  const seg = (key, options) => '<span class="seg" data-setting="' + key + '">' +
    options.map(([v, label]) => '<button data-val="' + v + '"' + (String(s[key]) === String(v) ? ' class="on"' : '') + '>' + label + '</button>').join('') + '</span>';
  const row = (name, desc, control) => '<div class="setting-row"><div><div class="s-name">' + name +
    '</div><div class="s-desc">' + desc + '</div></div>' + control + '</div>';
  $('#screen-settings').innerHTML = '<h1 class="page-title">' + T('settings') + '</h1><div class="page-sub">' +
    (s.lang === 'zh' ? '设置与进度保存在本机浏览器。' : 'Settings and progress are stored locally in your browser.') +
    '</div><div class="settings-list">' +
    row(T('language'), '中文 / English', seg('lang', [['zh','中文'],['en','English']])) +
    row(T('difficulty'), T('easy') + ' / ' + T('normal') + ' / ' + T('hard'),
      seg('difficulty', [['easy',T('easy')],['normal',T('normal')],['hard',T('hard')]])) +
    row(T('volume'), '0–100', '<input type="range" id="set-volume" min="0" max="100" value="' + Math.round(s.volume * 100) + '">') +
    row(T('music'), 'WebAudio', seg('music', [[true,T('on')],[false,T('off')]])) +
    row(T('grid'), '', seg('grid', [[true,T('on')],[false,T('off')]])) +
    row(T('dmgNumbers'), '', seg('dmg', [[true,T('on')],[false,T('off')]])) +
    row(T('animSpeed'), '', seg('anim', [[0.6,'0.6×'],[1,'1×'],[1.7,'1.7×']])) +
    row(T('resetSave'), s.lang === 'zh' ? '清空战役、英雄与成就' : 'Clear campaign, heroes and achievements',
      '<button class="btn danger small" id="set-reset">' + T('resetSave') + '</button>') +
    '</div>';
  document.querySelectorAll('[data-setting]').forEach(group => {
    group.querySelectorAll('button').forEach(b => b.onclick = () => {
      const keyName = group.dataset.setting;
      let v = b.dataset.val;
      if (v === 'true') v = true; else if (v === 'false') v = false;
      else if (!isNaN(+v) && keyName === 'anim') v = +v;
      G.save.settings[keyName] = v;
      applySettings(); saveGame(); renderTopbar(); renderSettings();
    });
  });
  $('#set-volume').oninput = e => {
    G.save.settings.volume = e.target.value / 100;
    AudioSys.ensure(); AudioSys.setVolume(G.save.settings.volume); saveGame();
  };
  $('#set-reset').onclick = () => {
    if (confirm(s.lang === 'zh' ? '确定清空全部存档？' : 'Erase all saved progress?')) {
      localStorage.removeItem(SAVE_KEY);
      G.save = defaultSave(); applySettings(); saveGame(); goScreen('title');
    }
  };
}
function renderHelp() {
  const zh = G.save.settings.lang === 'zh';
  $('#screen-help').innerHTML = '<h1 class="page-title">' + T('help') + '</h1><div class="page-sub">' +
    (zh ? '回合制战棋：移动 + 行动，利用地形与职业配合。' : 'Turn-based tactics: move + act, and let terrain and classes work together.') +
    '</div><div class="help-cols">' +
    '<div class="panel"><h3>' + (zh ? '一回合怎么打' : 'How a turn works') + '</h3><ul>' +
    (zh
      ? '<li>点击蓝色英雄选中，蓝色高亮格是移动范围（按地形耗点 BFS 计算），悬停预览路径。</li>' +
        '<li>移动后可攻击或放技能；红圈标记攻击范围内的敌人，点击查看命中/伤害/暴击预测再确认。</li>' +
        '<li>每名英雄每回合移动一次 + 行动一次；未攻击前可撤销移动。</li>' +
        '<li>全部行动后点「结束回合」，敌方 AI 行动：集火残血、占掩体高地、治疗者后撤。</li>' +
        '<li>技能有冷却与范围形状（单体/十字/圆形/直线/扇形），释放前高亮预览。</li>' +
        '<li><b>护送关：</b>把金圈 NPC 移动到东侧绿色出口。敌人会优先猎杀护送对象；NPC 倒下即败北。</li>' +
        '<li><b>敌方意图：</b>每个敌人头顶气泡显示其计划——⚔ 攻击、技能图标或 ➤ 逼近。点击敌人看详情。</li>' +
        '<li><b>转职：</b>英雄 3 级时在编成界面二选一专精分支（属性加成 + 第五个技能）。</li>' +
        '<li><b>商店：</b>用胜利金币买道具、装备与训练；道具在战斗右侧面板使用。</li>'
      : '<li>Click a blue hero; blue tiles are its movement range (BFS over terrain costs). Hover to preview the path.</li>' +
        '<li>After moving, attack or use a skill. Red reticles mark targets in range — click for a hit/damage/crit forecast.</li>' +
        '<li>Each hero moves once and acts once per turn; movement can be undone before attacking.</li>' +
        '<li>End Turn hands over to the AI: it focus-fires the wounded, uses cover and high ground, and retreats its healers.</li>' +
        '<li>Skills have cooldowns and shapes (single/cross/circle/line/fan) with highlighted previews.</li>' +
        '<li><b>Escort stages:</b> move the gold-ringed NPC to a green exit tile on the east edge. Enemies hunt the escort first; if the NPC falls, you lose.</li>' +
        '<li><b>Enemy intent:</b> the bubble above each enemy shows its plan — ⚔ attack, a skill icon, or ➤ advance. Click an enemy for details.</li>' +
        '<li><b>Promotion:</b> at level 3 each hero chooses one of two specialisations (stat bonuses + a fifth skill) on the deploy screen.</li>' +
        '<li><b>Shop:</b> spend victory gold on consumables, equipment and training; use items from the battle side panel.</li>') +
    '</ul></div>' +
    '<div class="panel"><h3>' + (zh ? '地形与克制' : 'Terrain & counters') + '</h3>' +
    '<table class="rules"><tr><th>' + (zh ? '要素' : 'Factor') + '</th><th>' + (zh ? '效果' : 'Effect') + '</th></tr>' +
    (zh
      ? '<tr><td>森林 / 废墟 / 村庄</td><td>掩体：被命中 -20% / -35% / -25%</td></tr>' +
        '<tr><td>高地打低地</td><td>每级高度差：命中 +7%，伤害 +10%</td></tr>' +
        '<tr><td>背刺 / 侧翼</td><td>无视掩体，暴击大幅提升</td></tr>' +
        '<tr><td>雨 / 雾 / 雪</td><td>全场命中 -8% / -12% / -6%</td></tr>' +
        '<tr><td>圣光 vs 亡灵</td><td>牧师惩击对亡灵双倍伤害</td></tr>' +
        '<tr><td>火焰 vs 巨魔</td><td>燃烧阻止巨魔再生</td></tr>'
      : '<tr><td>Forest / ruins / village</td><td>Cover: −20% / −35% / −25% to be hit</td></tr>' +
        '<tr><td>High ground</td><td>Per height level: +7% hit, +10% damage</td></tr>' +
        '<tr><td>Backstab / flank</td><td>Ignores cover, big crit bonus</td></tr>' +
        '<tr><td>Rain / fog / snow</td><td>Global hit −8% / −12% / −6%</td></tr>' +
        '<tr><td>Holy vs undead</td><td>Cleric Smite deals double to undead</td></tr>' +
        '<tr><td>Fire vs trolls</td><td>Burning stops troll regeneration</td></tr>') +
    '</table><p style="margin-top:10px">' +
    (zh ? '键盘：WASD/方向键光标 · 空格确认 · Tab 切英雄 · E 结束回合 · Esc 取消。进度自动存档。'
        : 'Keys: WASD/arrows cursor · Space confirm · Tab next hero · E end turn · Esc cancel. Progress auto-saves.') +
    '</p></div></div>';
}

/* ================= shop =================
   Spend victory gold: battle consumables, equipment (buy unowned,
   sell unequipped at half price) and hero training.                */
function renderShop() {
  const lang = G.save.settings.lang;
  const gold = G.save.gold;
  const afford = price => gold >= price;
  let html = '<h1 class="page-title">◉ ' + T('shop') + '</h1><div class="page-sub">' +
    (lang === 'zh'
      ? '金币来自胜利、宝箱、无尽波次与竞技场奖金。当前持有 ◉ <b style="color:var(--gold)">' + gold + '</b>。'
      : 'Gold comes from victories, chests, endless waves and arena prizes. You hold ◉ <b style="color:var(--gold)">' + gold + '</b>.') +
    '</div>';
  // consumables
  html += '<h2 class="shop-head">✚ ' + T('items') + '</h2><div class="shop-grid">';
  for (const item of SHOP_ITEMS) {
    const count = G.save.consumables[item.id] || 0;
    html += '<div class="codex-card shop-card"><div class="hero-head">' +
      '<div class="hero-badge" style="background:#2e4a2e">' + item.icon + '</div>' +
      '<div><div class="hero-name">' + L(item.name) + '</div>' +
      '<div class="hero-class">' + T('owned') + ' ×' + count + '</div></div></div>' +
      '<p>' + L(item.desc) + '</p>' +
      '<button class="btn small gold shop-buy" data-buy-item="' + item.id + '"' +
      (afford(item.price) ? '' : ' disabled') + '>' + T('buy') + ' · ◉ ' + item.price + '</button></div>';
  }
  html += '</div>';
  // training
  html += '<h2 class="shop-head">✦ ' + T('training') + ' (+' + TRAINING_XP + ' XP · ◉ ' + TRAINING_PRICE + ')</h2>' +
    '<div class="shop-grid">';
  for (const c of CLASSES) {
    const prog = G.save.heroes[c.id];
    const promo = promotionOf(c.id, prog.promotion);
    html += '<div class="codex-card shop-card"><div class="hero-head">' +
      '<div class="hero-badge" style="background:' + c.color + '">' + (promo ? promo.icon : c.icon) + '</div>' +
      '<div><div class="hero-name">' + L(c.hero) + '</div>' +
      '<div class="hero-class">' + (promo ? '★ ' + L(promo.name) : L(c.name)) + ' · ' + T('level') + ' ' +
      prog.level + ' · XP ' + prog.xp + '/' + (prog.level * 60) + '</div></div></div>' +
      '<div class="xp-bar"><i style="width:' + Math.round(prog.xp / (prog.level * 60) * 100) + '%"></i></div>' +
      '<button class="btn small gold shop-buy" data-train="' + c.id + '"' +
      (afford(TRAINING_PRICE) && prog.level < 10 ? '' : ' disabled') + '>' + T('training') + ' · ◉ ' + TRAINING_PRICE + '</button>' +
      (!prog.promotion && prog.level >= PROMOTE_LEVEL
        ? '<button class="btn small shop-buy" data-promote="' + c.id + '">★ ' + T('promote') + '</button>' : '') +
      '</div>';
  }
  html += '</div>';
  // equipment
  html += '<h2 class="shop-head">⚔ ' + T('codexGear') + '</h2><div class="shop-grid">';
  for (const item of EQUIPMENT) {
    const owned = G.save.inventory.includes(item.id);
    const wornBy = CLASSES.find(c => Object.values(G.save.heroes[c.id].equip).includes(item.id));
    const price = EQUIP_PRICE[item.rarity];
    html += '<div class="codex-card shop-card"><div class="hero-head">' +
      '<div class="hero-badge" style="background:#3a2c1e">' + item.icon + '</div>' +
      '<div><div class="hero-name" style="color:' + RARITY_COLOR[item.rarity] + '">' + L(item.name) + '</div>' +
      '<div class="hero-class">' + item.slot + ' · ' + item.rarity +
      (wornBy ? ' · ' + T('equipped') + '：' + L(wornBy.hero) : owned ? ' · ✓ ' + T('owned') : '') + '</div></div></div>' +
      '<p>' + Object.entries(item.mods).map(([k, v]) =>
        k.toUpperCase() + ' +' + (k === 'crit' || k === 'hit' ? Math.round(v * 100) + '%' : v)).join(' · ') + '</p>' +
      (owned
        ? '<button class="btn small shop-buy" data-sell="' + item.id + '"' + (wornBy ? ' disabled' : '') + '>' +
          T('sell') + ' · ◉ +' + Math.floor(price / 2) + '</button>'
        : '<button class="btn small gold shop-buy" data-buy-gear="' + item.id + '"' +
          (afford(price) ? '' : ' disabled') + '>' + T('buy') + ' · ◉ ' + price + '</button>') +
      '</div>';
  }
  html += '</div>';
  $('#screen-shop').innerHTML = html;
  document.querySelectorAll('[data-buy-item]').forEach(b => b.onclick = () => buyConsumable(b.dataset.buyItem));
  document.querySelectorAll('[data-buy-gear]').forEach(b => b.onclick = () => buyEquipment(b.dataset.buyGear));
  document.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => sellEquipment(b.dataset.sell));
  document.querySelectorAll('[data-train]').forEach(b => b.onclick = () => buyTraining(b.dataset.train));
  document.querySelectorAll('#screen-shop [data-promote]').forEach(b => b.onclick = () => showPromotions([b.dataset.promote]));
}
