// Emberfall Tactics — procedural WebAudio: no audio files, everything is
// synthesised (oscillators + filtered noise) so the game plays offline.
'use strict';

const AudioSys = {
  ctx: null, master: null, musicGain: null, musicTimer: null, chordStep: 0,
  volume: 0.7, musicOn: true,

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    return true;
  },
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; },

  tone(freq, dur, type, vol, slideTo, when) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + (when || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, filterFreq, when) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime + (when || 0);
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  },

  click()    { this.tone(660, 0.06, 'triangle', 0.10); },
  select()   { this.tone(520, 0.07, 'triangle', 0.10); this.tone(780, 0.07, 'triangle', 0.08, null, 0.05); },
  move()     { this.noise(0.12, 0.06, 700); this.tone(220, 0.10, 'sine', 0.05, 180); },
  swing()    { this.noise(0.14, 0.14, 2600); },
  hit()      { this.noise(0.16, 0.22, 900); this.tone(140, 0.16, 'square', 0.10, 70); },
  crit()     { this.noise(0.22, 0.26, 1800); this.tone(880, 0.20, 'sawtooth', 0.10, 220); this.tone(1320, 0.16, 'triangle', 0.12, null, 0.03); },
  miss()     { this.noise(0.12, 0.07, 3200); },
  bow()      { this.tone(900, 0.10, 'sine', 0.08, 300); },
  fire()     { this.noise(0.4, 0.20, 600); this.tone(180, 0.35, 'sawtooth', 0.06, 60); },
  frost()    { this.tone(1560, 0.3, 'sine', 0.10, 700); this.noise(0.25, 0.08, 4200); },
  zap()      { this.tone(1400, 0.14, 'square', 0.07, 200); this.noise(0.12, 0.10, 5000); },
  heal()     { [523, 659, 784].forEach((f, i) => this.tone(f, 0.28, 'sine', 0.10, null, i * 0.09)); },
  buff()     { [392, 523].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.10, null, i * 0.08)); },
  debuff()   { this.tone(330, 0.3, 'sawtooth', 0.07, 165); },
  death()    { this.tone(300, 0.45, 'triangle', 0.14, 55); this.noise(0.3, 0.10, 500); },
  levelup()  { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.13, null, i * 0.11)); },
  coin()     { this.tone(1180, 0.09, 'square', 0.06); this.tone(1560, 0.16, 'square', 0.06, null, 0.07); },
  victory()  { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.14, null, i * 0.16)); },
  defeat()   { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.13, null, i * 0.22)); },
  turnStart(){ this.tone(440, 0.12, 'triangle', 0.10); this.tone(660, 0.14, 'triangle', 0.10, null, 0.1); },
  enemyTurn(){ this.tone(262, 0.16, 'sawtooth', 0.07); this.tone(196, 0.2, 'sawtooth', 0.07, null, 0.13); },

  /* slow ember-court pad loop: Am – F – C – G arpeggios */
  startMusic() {
    if (!this.musicOn || this.musicTimer || !this.ensure()) return;
    const chords = [[220, 262, 330], [175, 220, 262], [262, 330, 392], [196, 247, 294]];
    const step = () => {
      if (!this.ctx) return;
      const chord = chords[this.chordStep % chords.length];
      chord.forEach((f, i) => {
        const t = this.ctx.currentTime + i * 0.55;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        o.connect(g); g.connect(this.musicGain);
        o.start(t); o.stop(t + 2.5);
      });
      this.chordStep++;
    };
    step();
    this.musicTimer = setInterval(step, 2400);
  },
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } },
};
