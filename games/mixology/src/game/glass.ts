import { clamp, smoothstep } from './color';

export type GlassKind = 'rocks' | 'highball' | 'wine' | 'coupe';

/** Vertical squash used to draw circular rims and surfaces as ellipses (camera slightly above the glass). */
export const PERSPECTIVE = 0.16;

export interface GlassSpec {
  kind: GlassKind;
  /** Widest interior radius, in glass units. */
  rx: number;
  /** Interior height, in glass units. */
  h: number;
  /** Thickness of the solid base under the liquid. */
  base: number;
  stem: number;
  foot: number;
  stemW: number;
  wall: number;
  /** Interior radius as a fraction of rx, from the bottom (t = 0) to the rim (t = 1). */
  profile: (t: number) => number;
}

export const GLASSES: Record<GlassKind, GlassSpec> = {
  rocks: {
    kind: 'rocks',
    rx: 62,
    h: 96,
    base: 13,
    stem: 0,
    foot: 0,
    stemW: 0,
    wall: 3.2,
    profile: (t) => 0.86 + 0.14 * t,
  },
  highball: {
    kind: 'highball',
    rx: 44,
    h: 214,
    base: 10,
    stem: 0,
    foot: 0,
    stemW: 0,
    wall: 2.8,
    profile: (t) => 0.82 + 0.18 * t,
  },
  wine: {
    kind: 'wine',
    rx: 64,
    h: 120,
    base: 3,
    stem: 92,
    foot: 48,
    stemW: 7,
    wall: 2.6,
    profile: (t) => {
      const a = 0.1 + 0.9 * Math.pow(Math.sin(Math.min(t / 0.58, 1) * Math.PI / 2), 0.85);
      return t <= 0.58 ? a : a * (1 - 0.2 * smoothstep(0, 1, (t - 0.58) / 0.42));
    },
  },
  coupe: {
    kind: 'coupe',
    rx: 84,
    h: 64,
    base: 3,
    stem: 84,
    foot: 46,
    stemW: 6,
    wall: 2.4,
    profile: (t) => 0.06 + 0.94 * Math.pow(Math.sin(clamp(t, 0, 1) * Math.PI / 2), 0.55),
  },
};

/** Height and half-width of the whole glass in glass units, used to fit it on screen. */
export function glassExtent(spec: GlassSpec): { height: number; halfWidth: number } {
  const top = spec.rx * spec.profile(1) * PERSPECTIVE + spec.wall;
  const bottom = spec.rx * spec.profile(0) * PERSPECTIVE + spec.base + spec.stem + spec.foot * PERSPECTIVE;
  let maxR = 0;
  for (let i = 0; i <= 20; i++) maxR = Math.max(maxR, spec.profile(i / 20));
  return { height: spec.h + top + bottom, halfWidth: Math.max(spec.rx * maxR + spec.wall, spec.foot) };
}

/**
 * Converts between millilitres and fill level for one glass. Volume is the integral of the
 * cross-section area, so a coupe fills slowly at the bottom and quickly near the rim.
 */
export class GlassVolume {
  private readonly cum: number[];
  private readonly n: number;

  constructor(spec: GlassSpec, readonly capacity: number, n = 256) {
    this.n = n;
    const cum = [0];
    let acc = 0;
    for (let i = 1; i <= n; i++) {
      const a = spec.profile((i - 1) / n);
      const b = spec.profile(i / n);
      acc += (a * a + b * b) / 2 / n;
      cum.push(acc);
    }
    this.cum = cum.map((v) => (v / acc) * capacity);
  }

  /** Fill level (0 to 1) for a volume in ml. */
  level(ml: number): number {
    const v = clamp(ml, 0, this.capacity);
    let lo = 0;
    let hi = this.n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= v) lo = mid;
      else hi = mid;
    }
    const span = this.cum[hi] - this.cum[lo];
    const f = span > 0 ? (v - this.cum[lo]) / span : 0;
    return (lo + f) / this.n;
  }

  /** Volume in ml at a fill level (0 to 1). */
  volume(t: number): number {
    const x = clamp(t, 0, 1) * this.n;
    const i = Math.min(this.n - 1, Math.floor(x));
    return this.cum[i] + (this.cum[i + 1] - this.cum[i]) * (x - i);
  }
}
