// Synthesized sounds, no audio files. Everything is an oscillator or a
// filtered noise burst through one AudioContext, created on the first user
// gesture (browsers block audio before that).

let ctx = null;
let engineNodes = null;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume();
}

/** A short tone: frequency slides from `from` to `to` over `dur` seconds. */
function tone({ from = 440, to = null, dur = 0.12, type = 'sine', gain = 0.15, when = 0 }) {
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A burst of noise through a bandpass filter. */
function noise({ dur = 0.15, freq = 800, q = 1, gain = 0.2, when = 0 }) {
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + when;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  place() { tone({ from: 220, to: 140, dur: 0.08, type: 'triangle', gain: 0.18 }); noise({ dur: 0.05, freq: 1200, gain: 0.08 }); },
  erase() { tone({ from: 300, to: 520, dur: 0.07, type: 'sine', gain: 0.1 }); },
  deny() { tone({ from: 160, to: 110, dur: 0.12, type: 'square', gain: 0.08 }); },
  crack() { noise({ dur: 0.12, freq: 2400, q: 2, gain: 0.25 }); tone({ from: 180, to: 70, dur: 0.1, type: 'triangle', gain: 0.12 }); },
  collapse() { noise({ dur: 0.5, freq: 300, q: 0.7, gain: 0.3 }); tone({ from: 90, to: 45, dur: 0.45, type: 'sawtooth', gain: 0.1 }); },
  click() { tone({ from: 660, dur: 0.04, type: 'sine', gain: 0.08 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ from: f, dur: 0.16, type: 'triangle', gain: 0.14, when: i * 0.09 }));
  },
  lose() { tone({ from: 320, to: 90, dur: 0.5, type: 'sawtooth', gain: 0.1 }); },
  engineStart() { tone({ from: 80, to: 140, dur: 0.25, type: 'sawtooth', gain: 0.06 }); },
};

/** A low engine hum while the rover runs. Call start() on run, stop() after. */
export function engineHum(start) {
  const c = ensureCtx();
  if (!c) return;
  if (start) {
    if (engineNodes) return;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 70;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = c.createGain();
    g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.3);
    osc.connect(filter).connect(g).connect(c.destination);
    osc.start();
    engineNodes = { osc, g };
  } else if (engineNodes) {
    const { osc, g } = engineNodes;
    engineNodes = null;
    g.gain.linearRampToValueAtTime(0.0, c.currentTime + 0.15);
    osc.stop(c.currentTime + 0.2);
  }
}
