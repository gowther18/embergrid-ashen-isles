// Synthesised sound: small WebAudio blips for hits, heals and fanfares,
// plus a slow minor-key pad. No audio files, starts on first interaction.
'use strict';

EG.audio = {
  ctx: null, muted: false,
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.pad();
    } catch (e) { this.ctx = null; }
  },
  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  pad() {
    if (!this.ctx) return;
    const notes = [110, 130.81, 164.81, 98];
    let step = 0;
    const play = () => {
      if (!this.muted) this.tone(notes[step % notes.length], 3.4, 'triangle', 0.022);
      step++;
    };
    play();
    setInterval(play, 3400);
  },
  click() { this.tone(660, 0.07, 'triangle', 0.05); },
  step()  { this.tone(180, 0.06, 'sine', 0.03, 140); },
  swing() { this.tone(520, 0.12, 'sawtooth', 0.04, 180); },
  bow()   { this.tone(900, 0.14, 'triangle', 0.05, 420); },
  hit()   { this.tone(140, 0.16, 'square', 0.07, 70); },
  crit()  { this.tone(1180, 0.22, 'square', 0.07, 240); },
  miss()  { this.tone(340, 0.14, 'sine', 0.05, 520); },
  heal()  { this.tone(523, 0.3, 'sine', 0.06, 784); },
  zap()   { this.tone(1400, 0.18, 'sawtooth', 0.05, 300); },
  boom()  { this.tone(90, 0.4, 'square', 0.1, 45); },
  ko()    { this.tone(300, 0.45, 'triangle', 0.08, 60); },
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.42, 'triangle', 0.08), i * 150));
  },
};
