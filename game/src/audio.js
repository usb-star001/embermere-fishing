// Embermere sound: every noise is generated with WebAudio in code. No audio
// files, no network. Cast splash, bite plip, reel clicks, surge creak, catch
// jingle, line snap, coin clink, plus a soft water-and-pad ambient loop.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(dur, gain = 0.25, filterFreq = 1200, delay = 0, type = 'lowpass') {
  if (!ensureAudio()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

export function playCast() {
  noiseBurst(0.28, 0.12, 2400, 0, 'bandpass');
  tone(620, 0.18, 'sine', 0.05, 240);
}

export function playSplash(big = false) {
  noiseBurst(big ? 0.5 : 0.3, big ? 0.3 : 0.18, big ? 900 : 1400);
  tone(big ? 180 : 260, 0.22, 'sine', 0.08, 90, 0.03);
}

export function playNibble() {
  tone(840, 0.09, 'sine', 0.1, 520);
}

export function playBite() {
  tone(1180, 0.12, 'triangle', 0.22, 700);
  tone(1560, 0.16, 'triangle', 0.16, 900, 0.07);
  playSplash(false);
}

export function playHook() {
  tone(420, 0.14, 'square', 0.08, 760);
  noiseBurst(0.16, 0.16, 1800);
}

let lastClick = 0;
export function playReelClick(tension) {
  const now = performance.now();
  if (now - lastClick < 90) return;
  lastClick = now;
  tone(1500 + tension * 6, 0.03, 'square', 0.045);
}

export function playSurge() {
  tone(140, 0.4, 'sawtooth', 0.07, 260);
  noiseBurst(0.3, 0.1, 700);
}

export function playSnap() {
  tone(1900, 0.08, 'square', 0.2, 300);
  noiseBurst(0.22, 0.24, 3000, 0.02, 'highpass');
}

export function playEscape() {
  tone(520, 0.3, 'sine', 0.12, 180);
  playSplash(false);
}

export function playCatch(rarityRank) {
  const base = [523, 659, 784];
  base.forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, null, i * 0.09));
  if (rarityRank >= 2) tone(1046, 0.3, 'triangle', 0.16, null, 0.28);
  if (rarityRank >= 3) tone(1318, 0.36, 'triangle', 0.15, null, 0.38);
  if (rarityRank >= 4) {
    tone(1568, 0.5, 'sine', 0.18, null, 0.48);
    tone(2093, 0.6, 'sine', 0.1, null, 0.58);
  }
  playSplash(true);
}

export function playCoin() {
  tone(1320, 0.07, 'square', 0.07);
  tone(1760, 0.12, 'square', 0.07, null, 0.06);
}

export function playBuy() {
  playCoin();
  tone(880, 0.14, 'triangle', 0.1, null, 0.12);
}

export function playDenied() {
  tone(220, 0.16, 'square', 0.09, 160);
}

export function playQuestDone() {
  [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.13, null, i * 0.08));
}

function startAmbient() {
  if (!ctx || ambientNodes) return;
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.97 + white * 0.03;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const g = ctx.createGain();
  g.gain.value = 0.16;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
  ambientNodes = { src, lfo };
  schedulePadChord();
}

const PAD_CHORDS = [
  [196, 247, 294],
  [175, 220, 262],
  [147, 196, 247],
  [165, 208, 262],
];
let padIndex = 0;
function schedulePadChord() {
  if (!ctx) return;
  const chord = PAD_CHORDS[padIndex % PAD_CHORDS.length];
  padIndex++;
  const t = ctx.currentTime;
  for (const freq of chord) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.022, t + 2.2);
    g.gain.linearRampToValueAtTime(0, t + 7.5);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 7.6);
  }
  setTimeout(schedulePadChord, 7600);
}
