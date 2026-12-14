// Procedural bar sounds with WebAudio, no audio files. Audio starts after the first tap or key press.
let enabled = true;
let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
let crackle: AudioBuffer;

let pourSrc: AudioBufferSourceNode | null = null;
let pourFilter: BiquadFilterNode;
let pourGain: GainNode;
let fizzSrc: AudioBufferSourceNode | null = null;
let fizzGain: GainNode;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on) pourStop();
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
  master.gain.value = 0.55;
  master.connect(ctx.destination);

  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // Sparse clicks with a quick decay, for the fizz of soda and prosecco.
  crackle = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const c = crackle.getChannelData(0);
  let env = 0;
  for (let i = 0; i < c.length; i++) {
    if (Math.random() < 0.0018) env = 0.9 * Math.random() + 0.1;
    c[i] = (Math.random() * 2 - 1) * env;
    env *= 0.985;
  }
  return ctx;
}

/** Call from a pointer or key event. */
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
  g.gain.exponentialRampToValueAtTime(gain, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.03);
}

export function pourStart(fizz: boolean): void {
  const c = ready();
  if (!c || pourSrc) return;
  pourSrc = c.createBufferSource();
  pourSrc.buffer = noise;
  pourSrc.loop = true;
  pourFilter = c.createBiquadFilter();
  pourFilter.type = 'bandpass';
  pourFilter.Q.value = 1.4;
  pourFilter.frequency.value = 700;
  pourGain = c.createGain();
  pourGain.gain.value = 0;
  pourSrc.connect(pourFilter).connect(pourGain).connect(master);
  pourSrc.start();

  if (fizz) {
    fizzSrc = c.createBufferSource();
    fizzSrc.buffer = crackle;
    fizzSrc.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    fizzGain = c.createGain();
    fizzGain.gain.value = 0;
    fizzSrc.connect(hp).connect(fizzGain).connect(master);
    fizzSrc.start();
  }
}

/** Pouring gets higher-pitched as the glass fills, like the real thing. */
export function pourUpdate(flow01: number, level01: number): void {
  if (!ctx || !pourSrc) return;
  const t = ctx.currentTime;
  pourGain.gain.setTargetAtTime(Math.min(0.5, flow01 * 0.55), t, 0.04);
  pourFilter.frequency.setTargetAtTime(520 + level01 * 2300 + flow01 * 260, t, 0.06);
  if (fizzSrc) fizzGain.gain.setTargetAtTime(flow01 * 0.9, t, 0.05);
}

export function pourStop(): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const stop = (src: AudioBufferSourceNode | null, gain: GainNode | undefined) => {
    if (!src || !gain) return;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0, t, 0.03);
    src.stop(t + 0.2);
  };
  stop(pourSrc, pourGain);
  stop(fizzSrc, fizzGain);
  pourSrc = null;
  fizzSrc = null;
}

export function clink(strength = 1): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const base = 2200 + Math.random() * 900;
  tone(base, t, 0.28, 0.16 * strength, 'sine');
  tone(base * 2.76, t, 0.16, 0.08 * strength, 'sine');
  tone(base * 5.4, t, 0.08, 0.04 * strength, 'sine');
}

/** A bell for a good pour. `step` raises the pitch for each success in a row. */
export function ding(step = 0): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  const f = 880 * Math.pow(2, step / 12);
  tone(f, t, 0.5, 0.18, 'sine');
  tone(f * 2, t, 0.35, 0.07, 'sine');
}

export function tick(): void {
  const c = ready();
  if (!c) return;
  tone(1500, c.currentTime, 0.04, 0.05, 'triangle');
}

export function thud(): void {
  const c = ready();
  if (!c) return;
  tone(160, c.currentTime, 0.18, 0.2, 'sine', 70);
}

export function uiClick(): void {
  const c = ready();
  if (!c) return;
  tone(660, c.currentTime, 0.06, 0.07, 'triangle');
}

/** A few spoon clinks against the glass. */
export function stirSound(): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 1200, t + i * 0.27 + Math.random() * 0.05, 0.12, 0.05, 'sine');
}

export function fanfare(stars: number): void {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  if (stars === 0) {
    tone(220, t, 0.25, 0.14, 'sawtooth', 150);
    tone(165, t + 0.2, 0.4, 0.14, 'sawtooth', 110);
    return;
  }
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const count = stars + 1;
  for (let i = 0; i < count; i++) {
    tone(notes[i], t + i * 0.11, 0.55, 0.16, 'triangle');
    tone(notes[i] * 2, t + i * 0.11, 0.35, 0.05, 'sine');
  }
  if (stars === 3) clink(1.3);
}
