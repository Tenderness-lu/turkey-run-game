// Procedural sound: every effect is synthesised with WebAudio, no audio files.
// Music is a tiny cheerful loop (square lead + triangle bass) on a lookahead timer.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, when = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.15, low = 400) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t0);
  }

  jump() { this.tone(320, 0.14, 'square', 0.08, 640); }
  dash() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.09, 'square', 0.09, null, i * 0.06)); }
  acorn() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.11, null, i * 0.07)); this.tone(2093, 0.22, 'sine', 0.09, null, 0.3); }
  coin() { this.tone(880, 0.07, 'sine', 0.1); this.tone(1318, 0.12, 'sine', 0.1, null, 0.07); }
  gold() { this.tone(659, 0.08, 'sine', 0.1); this.tone(988, 0.08, 'sine', 0.1, null, 0.08); this.tone(1318, 0.16, 'sine', 0.1, null, 0.16); }
  stumble() { this.noise(0.18, 0.2, 500); this.tone(220, 0.2, 'sawtooth', 0.1, 110); }
  hide() { this.tone(523, 0.1, 'triangle', 0.09); this.tone(784, 0.14, 'triangle', 0.09, null, 0.09); }
  click() { this.tone(700, 0.05, 'square', 0.06); }
  caught() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.1, null, i * 0.2)); }
  escaped() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.11, null, i * 0.13)); }

  startMusic() {
    if (!this.ensure() || this.musicTimer) return;
    const lead = [659, 784, 880, 784, 659, 587, 523, 587, 659, 784, 1046, 880, 784, 659, 587, 0];
    const bass = [131, 131, 175, 131, 98, 131, 175, 196, 131, 131, 175, 131, 98, 110, 131, 0];
    const beat = 0.21;
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const i = this.step % 16;
      if (lead[i]) this.tone(lead[i], beat * 0.9, 'square', 0.035);
      if (bass[i]) this.tone(bass[i], beat * 0.9, 'triangle', 0.06);
      this.step++;
    }, beat * 1000);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
