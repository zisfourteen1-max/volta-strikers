// Volta Strikers — sound: every effect is synthesised with WebAudio, no audio files.
// A tiny synth so the game stays silent files-wise and still pops on kicks and goals.

let ctx = null;
let muted = false;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  audioContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, lowpass) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

// A short thump when a foot meets the ball.
export function playKick(power) {
  tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.3, 70);
  noiseBurst(0.06, 0.12, 900);
}

// A sharper crack for a shot.
export function playShoot() {
  tone(220, 0.12, 'triangle', 0.35, 55);
  noiseBurst(0.1, 0.22, 2400);
}

// The crowd roars and a little two-note cheer plays on a goal.
export function playGoal() {
  noiseBurst(1.4, 0.5, 1400);
  tone(523, 0.16, 'square', 0.12);
  setTimeout(() => tone(784, 0.28, 'square', 0.12), 150);
}

// One referee whistle blast (two short, one long on full time).
export function playWhistle(long) {
  const blast = (t, d) => setTimeout(() => tone(2350, d, 'square', 0.1), t);
  blast(0, long ? 0.7 : 0.22);
  if (!long) blast(300, 0.22);
}

export function playClick() {
  tone(660, 0.05, 'sine', 0.12);
}
