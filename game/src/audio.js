// Pencil-and-paper sounds, synthesised with WebAudio: no audio files, no
// network. The context is created on the first user gesture, as browsers
// require, and every sound is a short shaped tone or a puff of noise.

let ctx = null;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noise(seconds, { gain = 0.16, delay = 0, lowpass = 900 } = {}) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ac.destination);
  source.start(t0);
}

/** A soft pencil scratch for each step onto fresh paper. */
export function soundStep() {
  noise(0.07, { gain: 0.05, lowpass: 2400 });
}

/** Two bright notes, like brass on brass. */
export function soundKey() {
  tone(1318, 0.16, { type: 'triangle', gain: 0.14 });
  tone(1760, 0.24, { type: 'triangle', gain: 0.14, delay: 0.09 });
}

/** A low thud and a rub of the eraser. */
export function soundCollapse() {
  tone(120, 0.4, { type: 'sine', gain: 0.22, slideTo: 45 });
  noise(0.45, { gain: 0.18, lowpass: 500 });
}

/** The gate chain rattles open. */
export function soundGate() {
  tone(392, 0.18, { type: 'square', gain: 0.05 });
  tone(587, 0.3, { type: 'square', gain: 0.05, delay: 0.12 });
}

/** A dull knock on the locked gate. */
export function soundLocked() {
  tone(180, 0.14, { type: 'square', gain: 0.07, slideTo: 140 });
}

/** A little surveyor's fanfare. */
export function soundWin() {
  [523, 659, 784, 1046].forEach((freq, i) => {
    tone(freq, 0.34, { type: 'triangle', gain: 0.15, delay: i * 0.13 });
  });
}

/** The ink runs dry. */
export function soundLose() {
  tone(330, 0.5, { type: 'triangle', gain: 0.13, slideTo: 196 });
}
