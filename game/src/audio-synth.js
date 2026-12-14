// Original synthesized sound: every effect is an oscillator/noise envelope made here —
// sword, bow, fire, frost, heal, steps, victory and defeat stingers. No audio files.
let ctx = null, muted = false, unlocked = false;
// Browsers refuse AudioContext before a user gesture (and log a warning): stay silent
// until the first pointer/key press, which is also when a player expects sound to begin.
if (typeof window !== 'undefined') {
  const unlock = () => { unlocked = true; };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }
function ac() {
  if (!unlocked) return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return; const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.1, delay = 0, low = 800) {
  if (muted) return; const c = ac(); if (!c) return;
  const t = c.currentTime + delay, len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination); src.start(t);
}
export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  step() { noise(0.05, 0.03, 0, 500); },
  sword() { noise(0.12, 0.12, 0, 2600); tone(220, 0.1, 'square', 0.05, 90); },
  bow() { tone(900, 0.16, 'sawtooth', 0.04, 300); noise(0.08, 0.05, 0, 1800); },
  fire() { noise(0.4, 0.16, 0, 900); tone(140, 0.35, 'sawtooth', 0.07, 60); },
  frost() { tone(1400, 0.3, 'sine', 0.08, 2200); tone(1900, 0.25, 'sine', 0.05, 2600, 0.06); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, null, i * 0.09)); },
  hit() { tone(160, 0.12, 'square', 0.1, 80); noise(0.1, 0.1, 0, 700); },
  crit() { tone(1200, 0.2, 'square', 0.08, 2400); noise(0.18, 0.14, 0, 2000); },
  miss() { noise(0.14, 0.06, 0, 3000); },
  death() { tone(300, 0.5, 'triangle', 0.12, 60); },
  turn() { tone(440, 0.1, 'triangle', 0.07); tone(587, 0.12, 'triangle', 0.07, null, 0.1); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, null, i * 0.18)); },
};
