// Procedural sounds with WebAudio: the crisp wafer snap is filtered noise, no audio files.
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
  master.gain.value = 0.6;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio(): void {
  const c = engine();
  if (c && c.state === 'suspended') void c.resume();
}

function ready(): AudioContext | null {
  if (!enabled) return null;
  const c = engine();
  return c && c.state === 'running' ? c : null;
}

function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine', slideTo?: number): void {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function burst(at: number, dur: number, gain: number, freq: number, q = 1.2, type: BiquadFilterType = 'bandpass'): void {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

export function pick(): void {
  const c = ready();
  if (!c) return;
  tone(520, c.currentTime, 0.07, 0.08, 'triangle', 760);
}

export function drop(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  tone(190, t, 0.12, 0.28, 'sine', 90);
  burst(t, 0.05, 0.12, 900, 0.8);
}

export function invalid(): void {
  const c = ready();
  if (!c) return;
  tone(240, c.currentTime, 0.12, 0.1, 'triangle', 170);
}

/** The snap of a wafer line. Higher pitch for bigger clears and longer combos. */
export function snap(lines: number, streak: number): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const n = Math.min(4, lines);
  for (let i = 0; i < n; i++) {
    const at = t + i * 0.07;
    burst(at, 0.06, 0.55, 3200 + i * 500, 2.2);
    burst(at + 0.012, 0.09, 0.3, 1600, 1.4);
    tone(110, at, 0.1, 0.2, 'sine', 60);
  }
  const base = 523.25 * Math.pow(2, Math.min(streak - 1, 8) / 12);
  [1, 1.26, 1.5].slice(0, 1 + Math.min(2, n - 1 + (streak > 1 ? 1 : 0))).forEach((m, i) => {
    tone(base * m, t + 0.05 + i * 0.06, 0.32, 0.12, 'triangle');
  });
}

/** A bar broken in two by hand. */
export function breakBar(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  burst(t, 0.05, 0.6, 3800, 2.5);
  burst(t + 0.02, 0.07, 0.3, 2000, 1.6);
}

export function perfect(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, t + i * 0.07, 0.5, 0.13, 'triangle'));
}

export function tick(): void {
  const c = ready();
  if (!c) return;
  tone(1400, c.currentTime, 0.05, 0.06, 'square');
}

export function gameOver(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  tone(392, t, 0.25, 0.14, 'triangle', 330);
  tone(294, t + 0.2, 0.45, 0.14, 'triangle', 220);
}

export function fanfare(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.1, 0.55, 0.15, 'triangle'));
}

export function uiClick(): void {
  const c = ready();
  if (!c) return;
  tone(700, c.currentTime, 0.05, 0.07, 'triangle');
}
