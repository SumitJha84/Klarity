/**
 * Knowledge Sonification — Web Audio API
 * Each domain gets a base frequency, green nodes → harmony, broken → dissonance
 */

const DOMAIN_FREQUENCIES = {
  Physics: 220,
  Chemistry: 330,
  Math: 440,
  Biology: 277,
  General: 349,
  'Computer Science': 392,
};

let audioCtx = null;
let isPlaying = false;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

export function playNodeTone(domain, status, duration = 0.3) {
  const ctx = getAudioContext();
  const baseFreq = DOMAIN_FREQUENCIES[domain] || 349;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.connect(gain);
  gain.connect(ctx.destination);

  if (status === 'fixed') {
    osc.frequency.value = baseFreq;
    osc.type = 'sine';
  } else if (status === 'misconception') {
    // Dissonant tritone
    osc.frequency.value = baseFreq * 1.414; // tritone interval
    osc.type = 'sawtooth';
  } else {
    osc.frequency.value = baseFreq * 0.75;
    osc.type = 'triangle';
  }

  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playResolutionChord() {
  const ctx = getAudioContext();
  const freqs = [261.63, 329.63, 392.00, 523.25]; // C major chord

  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);
    osc.start(ctx.currentTime + i * 0.15);
    osc.stop(ctx.currentTime + 2);
  });
}

export function playFixSound() {
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.setValueAtTime(400, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.2);
  osc.type = 'sine';
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

/** Cascade sonification: base Hz and step per depth level. */
export const TONE_BASE_FREQ = 400;
export const TONE_STEP = 50;

/**
 * Ascending tone that rises with cascade depth.
 * Depth 0 = 400Hz, Depth 1 = 450Hz, Depth 2 = 500Hz...
 */
export function playCascadeTone(depth) {
  const ctx = getAudioContext();
  const baseFreq = TONE_BASE_FREQ + depth * TONE_STEP;
  const duration = 0.4;

  // Primary tone
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.1, ctx.currentTime + duration);
  osc.type = 'sine';
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.start();
  osc.stop(ctx.currentTime + duration);

  // Harmonic shimmer (fifth above, quieter)
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.connect(gain2);
  gain2.connect(ctx.destination);
  osc2.frequency.value = baseFreq * 1.5;
  osc2.type = 'sine';
  gain2.gain.setValueAtTime(0.04, ctx.currentTime);
  gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration * 0.8);
  osc2.start();
  osc2.stop(ctx.currentTime + duration);
}

/**
 * Triumphant ascending arpeggio played when the entire cascade finishes.
 * C5 → E5 → G5 → C6 with increasing volume — victory fanfare.
 */
export function playCascadeComplete() {
  const ctx = getAudioContext();
  const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = freq;
    osc.type = 'sine';
    const startTime = ctx.currentTime + i * 0.12;
    gain.gain.setValueAtTime(0.1 + (i * 0.02), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.2);
    osc.start(startTime);
    osc.stop(startTime + 1.2);
  });

  // Sustained pad underneath
  const pad = ctx.createOscillator();
  const padGain = ctx.createGain();
  pad.connect(padGain);
  padGain.connect(ctx.destination);
  pad.frequency.value = 261.63; // C4
  pad.type = 'triangle';
  padGain.gain.setValueAtTime(0.06, ctx.currentTime);
  padGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);
  pad.start(ctx.currentTime);
  pad.stop(ctx.currentTime + 2);
}

export { DOMAIN_FREQUENCIES };
