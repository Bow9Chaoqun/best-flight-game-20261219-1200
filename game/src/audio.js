// Synthesised sound: a puttering radial engine, wind rush, ring chimes,
// parcel pickup arpeggio, warning klaxon and a soft crash thud.
// Everything is WebAudio oscillators and filtered noise — no audio files.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  // Browsers only allow audio after a user gesture; call on start.
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Engine: sawtooth putter through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 72;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();

    // Wind: looping noise buffer through a bandpass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(windFilter).connect(this.windGain).connect(ctx.destination);
    wind.start();
  }

  setFlight(throttle, speed01, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && !this.muted;
    this.engineOsc.frequency.setTargetAtTime(62 + throttle * 58, t, 0.08);
    this.engineGain.gain.setTargetAtTime(on ? 0.05 + throttle * 0.045 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(on ? 0.012 + speed01 * 0.05 : 0, t, 0.15);
  }

  tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  ringChime(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0.32, 'sine', 0.16);
    this.tone(base * 1.5, 0.42, 'sine', 0.12, 0.07);
    this.tone(base * 2, 0.5, 'triangle', 0.07, 0.14);
  }

  parcelPickup() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, i * 0.07));
  }

  nearMiss() { this.tone(1180, 0.18, 'sine', 0.08, 0, 1760); }
  warning() { this.tone(220, 0.16, 'square', 0.05); this.tone(220, 0.16, 'square', 0.05, 0.2); }
  thud() { this.tone(90, 0.45, 'sine', 0.3, 0, 38); this.tone(140, 0.3, 'triangle', 0.16, 0, 55); }
  fanfare() {
    [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.14, i * 0.11));
  }
  click() { this.tone(840, 0.07, 'triangle', 0.08); }
}
