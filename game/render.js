// Emberfall Tactics — canvas rendering: terrain tiles with procedural
// detail, unit tokens with class badges, range/attack/skill overlays,
// path preview, particles, weather and the animated title backdrop.
'use strict';

const Render = {
  particles: [],
  shake: 0,
  time: 0,

  burst(x, y, color, n, speed) {
    for (let i = 0; i < (n || 16); i++) {
      const a = Math.random() * Math.PI * 2, s = (0.4 + Math.random()) * (speed || 2.2);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.8,
        life: 1, decay: 0.02 + Math.random() * 0.025, color, r: 2 + Math.random() * 3 });
    }
  },
  ring(x, y, color) {
    this.particles.push({ x, y, vx:0, vy:0, life:1, decay:0.03, color, r:6, ring:true });
  },
  stepParticles(ctx) {
    this.particles = this.particles.filter(p => p.life > 0);
    for (const p of this.particles) {
      p.life -= p.decay; p.x += p.vx; p.y += p.vy; p.vy += 0.05;
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.ring) {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (1 - p.life) * 46, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life + 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawBoard(ctx, battle, view) {
    // view: {selected, moveRange(Map), path[], skillTiles[], targets:Set(uid),
    //        cursor:{x,y}, hover:{x,y}, showGrid, animUnit:{unit,px,py}}
    this.time += 0.016;
    const W = BOARD_W * TILE, H = BOARD_H * TILE;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.82; if (this.shake < 0.4) this.shake = 0;
    }
    for (let y = 0; y < BOARD_H; y++)
      for (let x = 0; x < BOARD_W; x++)
        this.drawTile(ctx, battle.tiles[y][x], battle.theme);
    // objective marker
    for (const row of battle.tiles) for (const t of row) if (t.objective) {
      const cx = t.x * TILE + TILE / 2, cy = t.y * TILE + TILE / 2;
      const pulse = 0.65 + Math.sin(this.time * 3.2) * 0.25;
      ctx.strokeStyle = 'rgba(232,179,75,' + pulse + ')'; ctx.lineWidth = 3;
      ctx.strokeRect(t.x * TILE + 4, t.y * TILE + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = '#e8b34b'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚑', cx, t.y * TILE + 19);
      if (battle.objective === 'capture') {
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(battle.captureProgress + '/3', cx, cy + TILE / 2 - 5);
      }
    }
    // escort exit gate
    for (const row of battle.tiles) for (const t of row) if (t.exit) {
      const cx = t.x * TILE + TILE / 2, cy = t.y * TILE + TILE / 2;
      const pulse = 0.55 + Math.sin(this.time * 3.6) * 0.3;
      ctx.fillStyle = 'rgba(92,184,92,' + (pulse * 0.5) + ')';
      ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(143,227,143,' + pulse + ')'; ctx.lineWidth = 3;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#dff5d8'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 3;
      ctx.fillText('➤', cx, cy + 7);
      ctx.shadowBlur = 0;
    }
    // movement range
    if (view.moveRange) {
      for (const node of view.moveRange.values()) {
        if (view.selected && node.x === view.selected.x && node.y === view.selected.y) continue;
        ctx.fillStyle = 'rgba(74,144,217,0.34)';
        ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(140,190,245,0.55)'; ctx.lineWidth = 1;
        ctx.strokeRect(node.x * TILE + 1.5, node.y * TILE + 1.5, TILE - 3, TILE - 3);
      }
    }
    // skill area preview
    if (view.skillTiles && view.skillTiles.length) {
      for (const t of view.skillTiles) {
        ctx.fillStyle = view.skillHeal ? 'rgba(92,184,92,0.40)' : 'rgba(224,106,44,0.42)';
        ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = view.skillHeal ? '#8fe38f' : '#ffb27a'; ctx.lineWidth = 2;
        ctx.strokeRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // path preview
    if (view.path && view.path.length > 1) {
      ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      view.path.forEach((p, i) => {
        const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke(); ctx.setLineDash([]);
      const last = view.path[view.path.length - 1];
      ctx.fillStyle = '#fff0c8';
      ctx.beginPath(); ctx.arc(last.x * TILE + TILE / 2, last.y * TILE + TILE / 2, 6, 0, Math.PI * 2); ctx.fill();
    }
    // units
    const sorted = [...battle.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
    for (const u of sorted) this.drawUnit(ctx, u, battle, view);
    // attack target markers
    if (view.targets) {
      for (const u of battle.units) {
        if (!u.alive || !view.targets.has(u.uid)) continue;
        const cx = u.x * TILE + TILE / 2, cy = u.y * TILE + TILE / 2;
        const r = 24 + Math.sin(this.time * 5) * 2.5;
        ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
          ctx.moveTo(cx + dx * (r + 2), cy + dy * (r + 2));
          ctx.lineTo(cx + dx * (r + 9), cy + dy * (r + 9));
        }
        ctx.stroke();
      }
    }
    // cursor / hover
    const cur = view.cursor || view.hover;
    if (cur) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
      ctx.strokeRect(cur.x * TILE + 2, cur.y * TILE + 2, TILE - 4, TILE - 4);
    }
    if (view.showGrid) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < BOARD_W; x++) { ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, H); }
      for (let y = 1; y < BOARD_H; y++) { ctx.moveTo(0, y * TILE); ctx.lineTo(W, y * TILE); }
      ctx.stroke();
    }
    this.stepParticles(ctx);
    this.drawWeather(ctx, battle.weather, W, H);
    // vignette
    const grad = ctx.createRadialGradient(W/2, H/2, H * 0.42, W/2, H/2, H * 0.95);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  },

  drawTile(ctx, t, theme) {
    const terr = TERRAIN[t.terrain];
    const x = t.x * TILE, y = t.y * TILE;
    const checker = (t.x + t.y) % 2 === 0;
    ctx.fillStyle = checker ? terr.color : terr.color2;
    ctx.fillRect(x, y, TILE, TILE);
    // deterministic per-tile detail
    const rng = makeRng(t.x * 131 + t.y * 197 + 7);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, TILE, TILE); ctx.clip();
    switch (t.terrain) {
      case 'forest': {
        for (let i = 0; i < 3; i++) {
          const tx = x + 12 + rng() * 34, ty = y + 16 + rng() * 26;
          ctx.fillStyle = '#4a3520'; ctx.fillRect(tx - 2, ty + 6, 4, 8);
          ctx.fillStyle = i ? '#2c4f2a' : '#356033';
          ctx.beginPath(); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx - 11, ty + 8); ctx.lineTo(tx + 11, ty + 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(140,200,120,0.35)';
          ctx.beginPath(); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx - 5, ty - 2); ctx.lineTo(tx + 2, ty - 2); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'mountain': case 'hill': {
        const peak = t.terrain === 'mountain' ? 26 : 16;
        ctx.fillStyle = t.terrain === 'mountain' ? '#7d786f' : '#8a7a50';
        ctx.beginPath();
        ctx.moveTo(x + 6, y + TILE - 8); ctx.lineTo(x + TILE / 2, y + TILE - 8 - peak - 14);
        ctx.lineTo(x + TILE - 6, y + TILE - 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(x + TILE / 2 - 7, y + TILE - 8 - peak - 1);
        ctx.lineTo(x + TILE / 2, y + TILE - 8 - peak - 14);
        ctx.lineTo(x + TILE / 2 + 7, y + TILE - 8 - peak - 1);
        ctx.lineTo(x + TILE / 2 + 2, y + TILE - 8 - peak + 4);
        ctx.lineTo(x + TILE / 2 - 2, y + TILE - 8 - peak + 4);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'river': case 'ice': {
        ctx.strokeStyle = t.terrain === 'river' ? 'rgba(170,220,250,0.55)' : 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = y + 12 + i * 16 + rng() * 5;
          ctx.beginPath();
          ctx.moveTo(x + 4, wy);
          ctx.bezierCurveTo(x + 18, wy - 5, x + 36, wy + 5, x + TILE - 4, wy - 2);
          ctx.stroke();
        }
        break;
      }
      case 'bridge': {
        ctx.fillStyle = '#6e5230';
        for (let i = 0; i < 5; i++) ctx.fillRect(x + 3, y + 4 + i * 11, TILE - 6, 8);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + 3, y + 2, 5, TILE - 4); ctx.fillRect(x + TILE - 8, y + 2, 5, TILE - 4);
        break;
      }
      case 'ruins': case 'wall': {
        ctx.fillStyle = t.terrain === 'wall' ? '#655e56' : '#7a7166';
        ctx.fillRect(x + 7, y + 14, 18, 34); ctx.fillRect(x + 30, y + 24, 20, 24);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x + 7, y + 14, 18, 5); ctx.fillRect(x + 30, y + 24, 20, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x + 10, y + 22, 5, 5); ctx.fillRect(x + 36, y + 32, 5, 5);
        if (t.terrain === 'wall') {
          ctx.fillStyle = '#57504a';
          for (let i = 0; i < 4; i++) ctx.fillRect(x + 5 + i * 14, y + 6, 9, 9);
        }
        break;
      }
      case 'village': {
        ctx.fillStyle = '#a8875a'; ctx.fillRect(x + 13, y + 26, 32, 22);
        ctx.fillStyle = '#8a3d24';
        ctx.beginPath(); ctx.moveTo(x + 9, y + 27); ctx.lineTo(x + TILE / 2, y + 10); ctx.lineTo(x + TILE - 9, y + 27); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd98a'; ctx.fillRect(x + 24, y + 34, 9, 14);
        break;
      }
      case 'swamp': {
        ctx.fillStyle = 'rgba(90,120,70,0.7)';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(x + 12 + rng() * 34, y + 14 + rng() * 30, 8 + rng() * 6, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#5d7040'; ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
          const rx = x + 8 + rng() * 42;
          ctx.beginPath(); ctx.moveTo(rx, y + TILE - 6); ctx.lineTo(rx + 2, y + TILE - 22 - rng() * 8); ctx.stroke();
        }
        break;
      }
      case 'lava': {
        const glow = 0.5 + Math.sin(this.time * 2 + t.x + t.y) * 0.3;
        ctx.fillStyle = 'rgba(255,140,40,' + glow + ')';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(x + 14 + rng() * 30, y + 14 + rng() * 30, 9 + rng() * 7, 5, rng(), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,220,120,0.9)';
        ctx.beginPath(); ctx.arc(x + 20 + rng() * 18, y + 20 + rng() * 18, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'ember': {
        ctx.fillStyle = 'rgba(255,120,40,0.55)';
        for (let i = 0; i < 5; i++) ctx.fillRect(x + rng() * 50, y + rng() * 50, 3, 3);
        break;
      }
      case 'snow': {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + rng() * 52, y + rng() * 52, 2, 0, Math.PI * 2); ctx.fill(); }
        break;
      }
      case 'road': {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + rng() * 48, y + rng() * 48, 6, 4);
        break;
      }
      case 'chest': {
        ctx.fillStyle = '#7a5a28'; ctx.fillRect(x + 13, y + 24, 32, 22);
        ctx.fillStyle = '#966f30'; ctx.fillRect(x + 13, y + 17, 32, 10);
        ctx.fillStyle = '#e8b34b'; ctx.fillRect(x + 26, y + 24, 6, 9);
        ctx.strokeStyle = '#4a3512'; ctx.lineWidth = 2; ctx.strokeRect(x + 13, y + 17, 32, 29);
        break;
      }
      default: {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        for (let i = 0; i < 3; i++) ctx.fillRect(x + rng() * 50, y + rng() * 50, 5, 3);
      }
    }
    ctx.restore();
    // height pips
    if (terr.height > 0) {
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('▲'.repeat(terr.height), x + 4, y + 13);
    }
    if (terr.cover >= 0.3) {
      ctx.fillStyle = 'rgba(180,220,255,0.85)';
      ctx.font = '11px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('🛡', x + TILE - 4, y + 14);
    }
  },

  drawUnit(ctx, u, battle, view) {
    let px = u.x * TILE + TILE / 2, py = u.y * TILE + TILE / 2;
    if (view.animUnit && view.animUnit.unit === u) { px = view.animUnit.px; py = view.animUnit.py; }
    const bob = Math.sin(this.time * 2.4 + u.uid * 1.7) * 1.6;
    const done = u.side === 'player' && u.acted;
    ctx.save();
    if (done) ctx.globalAlpha = 0.55;
    if (u.statuses.stealth) ctx.globalAlpha = 0.45;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(px, py + 19, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    // selection ring
    if (view.selected === u) {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(px, py + 18, 23 + Math.sin(this.time * 4) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // side ring (escort NPC gets a pulsing gold ring)
    ctx.strokeStyle = u.kind === 'npc' ? '#ffd94d' : u.side === 'player' ? '#6ab0f5' : '#f56a5a';
    if (u.kind === 'npc') {
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(px, py + 18, 22 + Math.sin(this.time * 4) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 18, 19, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
    // body: hooded token with class colour
    const R = u.boss ? 21 : 17;
    const grad = ctx.createRadialGradient(px - 6, py - 12 + bob, 4, px, py + bob, R + 4);
    grad.addColorStop(0, lighten(u.color, 0.45));
    grad.addColorStop(1, u.color);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(px, py + bob, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.boss ? '#ffd94d' : 'rgba(0,0,0,0.55)';
    ctx.lineWidth = u.boss ? 3 : 2; ctx.stroke();
    // shoulders / cloak
    ctx.fillStyle = darken(u.color, 0.25);
    ctx.beginPath();
    ctx.moveTo(px - R, py + bob + R * 0.55);
    ctx.quadraticCurveTo(px, py + bob + R * 0.05, px + R, py + bob + R * 0.55);
    ctx.quadraticCurveTo(px, py + bob + R * 1.05, px - R, py + bob + R * 0.55);
    ctx.fill();
    // class glyph
    ctx.fillStyle = '#fff';
    ctx.font = 'bold ' + (u.boss ? 24 : 20) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 3;
    ctx.fillText(u.icon, px, py + bob - 2);
    ctx.shadowBlur = 0; ctx.textBaseline = 'alphabetic';
    // boss crown
    if (u.boss) { ctx.font = '15px sans-serif'; ctx.fillText('♔', px, py + bob - R - 3); }
    // status icons
    const sts = Object.keys(u.statuses);
    sts.slice(0, 3).forEach((s, i) => {
      ctx.font = '12px sans-serif';
      ctx.fillText(STATUS[s] ? STATUS[s].icon : '•', px - 14 + i * 14, py + bob - R - 2);
    });
    ctx.restore();
    // hp bar
    const bw = 40, bx = px - bw / 2, by = py + 23;
    ctx.fillStyle = 'rgba(10,6,3,0.8)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
    const frac = clamp(u.hp / u.maxHp, 0, 1);
    ctx.fillStyle = u.side === 'player' ? (frac < 0.3 ? '#e06a5f' : '#6fce6f') : '#e0855f';
    ctx.fillRect(bx, by, bw * frac, 6);
    if (u.statuses.shield && u.statuses.shield.amount > 0) {
      ctx.fillStyle = '#bcd9f5';
      ctx.fillRect(bx, by, Math.min(bw, bw * u.statuses.shield.amount / u.maxHp), 2.5);
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9.5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(u.hp + '', px, by + 6.5);
    // intent bubble above enemies (what it plans to do next)
    if (u.side === 'enemy' && u.intent && battle.phase === 'player' && !view.hideIntent) {
      const label = u.intent.icon;
      ctx.font = 'bold 12px sans-serif';
      const w = Math.max(20, ctx.measureText(label).width + 10);
      const bx2 = px - w / 2, by2 = py - 44;
      ctx.fillStyle = u.intent.kind === 'skill' ? 'rgba(74,45,110,0.92)'
        : u.intent.kind === 'attack' ? 'rgba(122,46,42,0.92)' : 'rgba(20,14,9,0.88)';
      ctx.strokeStyle = u.intent.kind === 'skill' ? '#cdb2ee' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx2, by2, w, 17, 8); else ctx.rect(bx2, by2, w, 17);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 4, by2 + 17); ctx.lineTo(px + 4, by2 + 17); ctx.lineTo(px, by2 + 22);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.fillText(label, px, by2 + 13);
    }
    // promotion star pip
    if (u.promotion) {
      ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 3;
      ctx.fillText('★', px + 17, py - 13);
      ctx.shadowBlur = 0;
    }
  },

  drawWeather(ctx, weather, W, H) {
    if (weather === 'clear') return;
    const t = this.time;
    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(170,205,240,0.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = ((i * 97 + t * 320) % (W + 40)) - 20;
        const y = (i * 61 + t * 560) % H;
        ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
      }
      ctx.stroke();
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 80; i++) {
        const x = (i * 83 + Math.sin(t + i) * 18 + W) % W;
        const y = (i * 47 + t * 46) % H;
        ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'fog') {
      for (let i = 0; i < 6; i++) {
        const x = ((i * 230 + t * 22) % (W + 320)) - 160;
        const y = 60 + i * 95;
        const g = ctx.createRadialGradient(x, y, 10, x, y, 190);
        g.addColorStop(0, 'rgba(200,210,215,0.20)'); g.addColorStop(1, 'rgba(200,210,215,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, 190, 52, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  },

  /* animated title backdrop: a demo skirmish on a generated map */
  drawTitleBackdrop(ctx, w, h, t) {
    if (!this._titleBattle) {
      this._titleBattle = createBattle({
        mode:'demo', theme:'plains', seed:4242, title:{en:'',zh:''}, objective:'rout',
        squad:['knight','sword','archer','mage','cleric','rogue'],
        foes:['orc','goblin','cultist','wolfrider','skeleton','gargoyle'], save:null,
      });
      // Demo units live in the vertically visible band (rows 3–7): the
      // backdrop is cover-fitted, so rows near the top/bottom edge are
      // cropped — nothing important may stand there.
      const pos = [[2,3],[3,5],[2,7],[1,4],[1,6],[4,4],[11,3],[10,5],[11,7],[12,4],[12,6],[9,4]];
      this._titleBattle.units.forEach((u, i) => { if (pos[i]) { u.x = pos[i][0]; u.y = pos[i][1]; } });
      this._titleBattle.tiles.flat().forEach(t => { t.objective = false; });
      refreshIntents(this._titleBattle);
    }
    const b = this._titleBattle;
    ctx.save();
    // cover-fit, but bias the crop so the visible band is rows ~2.4–8.6
    // and fade both edges into the page background (no hard cut tiles)
    const scale = Math.max(w / (BOARD_W * TILE), h / (BOARD_H * TILE));
    ctx.translate((w - BOARD_W * TILE * scale) / 2, (h - BOARD_H * TILE * scale) / 2);
    ctx.scale(scale, scale);
    // gentle patrol: units bob and occasionally spark
    if ((t * 60 | 0) % 90 === 0) {
      const u = b.units[(Math.random() * b.units.length) | 0];
      this.burst(u.x * TILE + TILE / 2, u.y * TILE + 20, u.side === 'player' ? '#ffd94d' : '#ff8a5f', 7, 1.4);
    }
    this.drawBoard(ctx, b, { showGrid:false, hideIntent:true });
    ctx.restore();
    // edge fades: cropped terrain dissolves into the dark frame instead
    // of ending in a hard horizontal cut
    for (const [y0, y1] of [[0, 74], [h, h - 84]]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(16,11,7,0.96)');
      g.addColorStop(1, 'rgba(16,11,7,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
    }
    const side = ctx.createLinearGradient(0, 0, w, 0);
    side.addColorStop(0, 'rgba(16,11,7,0.55)');
    side.addColorStop(0.14, 'rgba(16,11,7,0)');
    side.addColorStop(0.86, 'rgba(16,11,7,0)');
    side.addColorStop(1, 'rgba(16,11,7,0.55)');
    ctx.fillStyle = side; ctx.fillRect(0, 0, w, h);
    // ember drift
    ctx.fillStyle = 'rgba(255,150,60,0.8)';
    for (let i = 0; i < 42; i++) {
      const x = (i * 173 + Math.sin(t * 0.7 + i * 2.1) * 30 + w) % w;
      const y = h - ((i * 89 + t * (14 + (i % 5) * 6)) % (h + 30));
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.6 + i));
      ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
const lighten = (hex, f) => shade(hex, f);
const darken = (hex, f) => shade(hex, -f);
