// Web Audio 로 만드는 효과음 (외부 음원 없음)
export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  tone({ freq = 440, type = 'square', dur = 0.12, gain = 0.2, slide = 0, delay = 0, attack = 0.005 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.18, gain = 0.18, delay = 0, filter = 900 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filter;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }

  shot() {
    this.tone({ freq: 520, type: 'square', dur: 0.06, gain: 0.055, slide: -260 });
    this.noise({ dur: 0.05, gain: 0.05, filter: 2200 });
  }

  gate(positive = true) {
    if (positive) {
      [0, 1, 2].forEach((i) => this.tone({ freq: 520 * Math.pow(1.18, i), type: 'triangle', dur: 0.12, gain: 0.12, delay: i * 0.055 }));
    } else {
      [0, 1].forEach((i) => this.tone({ freq: 300 * Math.pow(0.72, i), type: 'sawtooth', dur: 0.16, gain: 0.1, delay: i * 0.08 }));
    }
  }

  hit() {
    this.noise({ dur: 0.13, gain: 0.16, filter: 650 });
    this.tone({ freq: 150, type: 'square', dur: 0.07, gain: 0.06, slide: -40 });
  }

  clash() {
    this.noise({ dur: 0.07, gain: 0.07, filter: 1600 });
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.14, delay: i * 0.12 }));
    this.tone({ freq: 1046, type: 'sine', dur: 0.5, gain: 0.07, delay: 0.5 });
  }

  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, type: 'sawtooth', dur: 0.3, gain: 0.1, delay: i * 0.13 }));
  }

  coin() {
    this.tone({ freq: 880, type: 'square', dur: 0.06, gain: 0.05 });
    this.tone({ freq: 1320, type: 'square', dur: 0.08, gain: 0.045, delay: 0.05 });
  }
}
