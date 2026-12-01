// All of Lanternwake's sound, made live with WebAudio (no sound files): the surf, cannon thunder,
// splashes, splintering hits, coins, the lookout's bell, a commission's fanfare, and a slow fiddle-and-drone shanty of the
// game's own. Starts on the first key or click, as browsers require.

let ac = null;
let master = null;
let musicGain = null;
let noiseBuffer = null;
let musicTimer = null;

export function startAudio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  ac = new Ctor();
  master = ac.createGain();
  master.gain.value = 0.7;
  master.connect(ac.destination);
  noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  startSurf();
  musicGain = ac.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
  scheduleMusic();
}

export function setMuted(muted) {
  if (master) master.gain.value = muted ? 0 : 0.7;
}

function noise(duration, filterType, freq, q, gainValue, when = 0) {
  const t = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ac.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gainValue, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random());
  src.stop(t + duration + 0.05);
  return { f, t };
}

function tone(type, freq, duration, gainValue, when = 0, slideTo = null, out = master) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gainValue, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + duration + 0.05);
}

/** Endless surf: filtered noise whose cutoff breathes like breaking swell. */
function startSurf() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 500;
  const g = ac.createGain();
  g.gain.value = 0.12;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 300;
  lfo.connect(lfoGain).connect(f.frequency);
  src.connect(f).connect(g).connect(master);
  src.start();
  lfo.start();
}

/** A broadside: a deep thump and a rolling crack for each gun, slightly staggered. */
export function sfxCannon(guns = 4, distant = false) {
  if (!ac) return;
  const vol = distant ? 0.35 : 1;
  for (let i = 0; i < guns; i += 1) {
    const when = i * 0.07 + Math.random() * 0.03;
    tone('sine', 120, 0.5, 0.7 * vol, when, 38);
    noise(0.7, 'lowpass', 900, 0.7, 0.8 * vol, when);
    noise(0.18, 'bandpass', 2400, 1.2, 0.25 * vol, when);
  }
}

export function sfxSplash() {
  if (!ac) return;
  noise(0.45, 'bandpass', 1300, 0.8, 0.25);
}

export function sfxHit(ours) {
  if (!ac) return;
  noise(0.35, 'highpass', 1800, 0.6, 0.45);
  tone('square', ours ? 90 : 160, 0.22, 0.25, 0, 50);
}

export function sfxCoin() {
  if (!ac) return;
  tone('triangle', 1318, 0.18, 0.2);
  tone('triangle', 1760, 0.3, 0.18, 0.08);
}

export function sfxBell() {
  if (!ac) return;
  for (const [f, w] of [[880, 0], [1320, 0.01], [2210, 0.02]]) tone('sine', f, 1.4, 0.12, w);
  for (const [f, w] of [[880, 0.45], [1320, 0.46]]) tone('sine', f, 1.2, 0.1, w);
}

/** A commission completed: a rising four-note brass-like flourish. */
export function sfxFanfare() {
  if (!ac) return;
  [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42]].forEach(([f, w], i) => {
    tone('triangle', f, i === 3 ? 0.9 : 0.22, 0.16, w);
    tone('sawtooth', f / 2, i === 3 ? 0.9 : 0.22, 0.04, w);
  });
}

export function sfxSink() {
  if (!ac) return;
  noise(2.2, 'lowpass', 400, 0.5, 0.6);
  tone('sawtooth', 70, 1.8, 0.2, 0, 30);
}

export function sfxDig() {
  if (!ac) return;
  noise(0.12, 'bandpass', 600, 2, 0.3);
}

// The shanty: a minor-key tune over a drone, one note every beat, looping.
const TUNE = [
  0, 3, 5, 7, 5, 3, 0, -2, 0, 3, 7, 10, 8, 7, 5, 3,
  5, 7, 8, 7, 5, 3, 2, 3, 0, 3, 5, 3, 2, -2, 0, null,
];
const ROOT = 196;
const BEAT = 0.42;
let step = 0;

function scheduleMusic() {
  const play = () => {
    if (!ac) return;
    const n = TUNE[step % TUNE.length];
    if (n !== null) {
      const f = ROOT * Math.pow(2, n / 12);
      tone('triangle', f * 2, BEAT * 1.6, 0.35, 0, null, musicGain);
      tone('sine', f * 4, BEAT * 0.5, 0.06, 0.02, null, musicGain);
    }
    if (step % 8 === 0) {
      tone('sawtooth', ROOT / 2, BEAT * 8, 0.08, 0, null, musicGain);
      tone('sine', (ROOT / 2) * 1.5, BEAT * 8, 0.06, 0, null, musicGain);
    }
    if (step % 2 === 0) noise(0.08, 'bandpass', 180, 3, 0.25, 0);
    step += 1;
  };
  musicTimer = setInterval(play, BEAT * 1000);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
