// Procedural 8-bit sound: square and noise voices through WebAudio, no audio files.
// Audio only starts after the player's first tap or key press, as browsers require.

export type Sfx = 'reveal' | 'cascade' | 'flag' | 'unflag' | 'boom' | 'win' | 'face';

let enabled = true;
let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function engine(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Call from the first pointer or key event. */
export function unlockAudio(): void {
  const c = engine();
  if (c && c.state === 'suspended') void c.resume();
}

function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'square', slideTo?: number): void {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function burst(at: number, dur: number, gain: number, from: number, to: number): void {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master);
  src.start(at);
  src.stop(at + dur + 0.02);
}

export function sfx(name: Sfx): void {
  if (!enabled) return;
  const c = engine();
  if (!c || c.state === 'closed') return;
  if (c.state === 'suspended') void c.resume();
  const t = c.currentTime + 0.005;
  switch (name) {
    case 'reveal':
      tone(740, t, 0.035, 0.1);
      break;
    case 'cascade':
      [494, 587, 698, 880, 988].forEach((f, i) => tone(f, t + i * 0.035, 0.04, 0.09));
      break;
    case 'flag':
      tone(523, t, 0.045, 0.1);
      tone(698, t + 0.045, 0.06, 0.1);
      break;
    case 'unflag':
      tone(698, t, 0.045, 0.1);
      tone(440, t + 0.045, 0.06, 0.1);
      break;
    case 'boom':
      burst(t, 0.7, 0.55, 2400, 90);
      tone(150, t, 0.6, 0.3, 'sawtooth', 32);
      break;
    case 'win':
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.1, i === 6 ? 0.5 : 0.11, 0.1));
      break;
    case 'face':
      tone(330, t, 0.05, 0.08);
      break;
  }
}
