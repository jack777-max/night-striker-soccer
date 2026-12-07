// All sound is synthesised with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture (browsers block sound before one), and every
// call is a no-op until then, so the screenshot staging path stays silent.

let context = null;
let master = null;
let crowdGain = null;
let crowdSource = null;

/** Call from a user gesture (Enter, click, key) so later sounds are allowed. */
export function unlockAudio() {
  try {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
  } catch {
    // Sound is garnish: a game with no audio still plays.
  }
}

function ready() {
  return context !== null && master !== null && context.state === 'running';
}

function tone({ type = 'sine', from = 440, to = 440, duration = 0.15, volume = 0.3, when = 0 }) {
  if (!ready()) return;
  const t0 = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + duration);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function noiseBurst({ duration = 0.4, volume = 0.4, frequency = 1200, when = 0 }) {
  if (!ready()) return;
  const t0 = context.currentTime + when;
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = 0.6;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** A referee whistle: one blast, or three short blasts for full time. */
export function playWhistle(blasts = 1) {
  for (let i = 0; i < blasts; i += 1) {
    tone({ type: 'square', from: 2350, to: 2150, duration: 0.28, volume: 0.16, when: i * 0.36 });
    tone({ type: 'square', from: 2450, to: 2250, duration: 0.28, volume: 0.08, when: i * 0.36 });
  }
}

/** The thump of a boot on the ball; louder and lower for a full power shot. */
export function playKick(power = 0.5) {
  tone({ type: 'sine', from: 150, to: 55, duration: 0.12, volume: 0.25 + power * 0.35 });
  noiseBurst({ duration: 0.06, volume: 0.12 + power * 0.2, frequency: 700 });
}

/** A short pass tick. */
export function playPass() {
  tone({ type: 'sine', from: 320, to: 180, duration: 0.07, volume: 0.16 });
}

/** The crowd rises: a swell of filtered noise that fades over `seconds`. */
export function playCheer(seconds = 2.5) {
  noiseBurst({ duration: seconds, volume: 0.5, frequency: 1000 });
  noiseBurst({ duration: seconds * 0.7, volume: 0.3, frequency: 2400, when: 0.08 });
  tone({ type: 'sine', from: 520, to: 780, duration: 0.5, volume: 0.05, when: 0.05 });
}

/** A low groan when a shot is saved or flies wide. */
export function playGroan() {
  noiseBurst({ duration: 0.7, volume: 0.22, frequency: 500 });
}

/** Start the quiet bed of crowd murmur under play; call once per match. */
export function startCrowdBed() {
  if (!ready() || crowdSource) return;
  try {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    crowdSource = context.createBufferSource();
    crowdSource.buffer = buffer;
    crowdSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = context.createGain();
    crowdGain.gain.value = 0.035;
    crowdSource.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    crowdSource.start();
  } catch {
    crowdSource = null;
  }
}

/** Lift the murmur while the crowd is excited (0 to 1), back down as it fades. */
export function setCrowdExcitement(level) {
  if (!ready() || !crowdGain) return;
  crowdGain.gain.setTargetAtTime(0.035 + level * 0.1, context.currentTime, 0.4);
}
