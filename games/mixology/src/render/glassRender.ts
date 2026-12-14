import { PERSPECTIVE, type GlassSpec, type GlassVolume } from '../game/glass';
import { lighten, rgba, type RGB } from '../game/color';

type Pt = readonly [number, number];

export interface Band {
  t0: number;
  t1: number;
  rgb: RGB;
  a: number;
}

/** A glass placed on screen. `by` is the y of the centre of the interior floor. */
export class GlassView {
  cx = 0;
  by = 0;
  s = 1;

  constructor(
    readonly spec: GlassSpec,
    readonly vol: GlassVolume,
  ) {}

  place(cx: number, by: number, s: number): void {
    this.cx = cx;
    this.by = by;
    this.s = s;
  }

  get H(): number {
    return this.spec.h * this.s;
  }
  get wall(): number {
    return Math.max(1.6, this.spec.wall * this.s);
  }
  rad(t: number): number {
    return this.spec.rx * this.spec.profile(t) * this.s;
  }
  ry(t: number): number {
    return this.rad(t) * PERSPECTIVE;
  }
  y(t: number): number {
    return this.by - t * this.H;
  }
  /** Lowest point of the whole glass. */
  get floorY(): number {
    const sp = this.spec;
    return this.by + this.ry(0) + (sp.base + sp.stem) * this.s + sp.foot * PERSPECTIVE * this.s;
  }
  /** Highest point of the rim. */
  get topY(): number {
    return this.y(1) - this.ry(1) - this.wall;
  }
  /** Distance from the interior floor to the lowest point of the glass. */
  get dropBelowFloor(): number {
    return this.floorY - this.by;
  }
}

function edge(g: GlassView, side: -1 | 1, ta: number, tb: number, n: number, extra = 0): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = ta + ((tb - ta) * i) / n;
    out.push([g.cx + side * (g.rad(t) + extra), g.y(t)]);
  }
  return out;
}

function arc(
  cx: number,
  yc: number,
  r: number,
  ry: number,
  u0: number,
  u1: number,
  n: number,
  front: boolean,
  wave?: (u: number) => number,
  drop = 0,
): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    const k = Math.sqrt(Math.max(0, 1 - u * u));
    const w = wave ? wave(u) : 0;
    out.push([cx + r * u, yc + (front ? 1 : -1) * ry * k - w + drop]);
  }
  return out;
}

function toPath(pts: Pt[]): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}

type WaveFn = (u: number) => number;

function bandPath(g: GlassView, t0: number, t1: number, w0?: WaveFn, w1?: WaveFn, overlap = 0): Path2D {
  const pts: Pt[] = [];
  pts.push(...edge(g, -1, t1, t0, 8));
  pts.push(...arc(g.cx, g.y(t0), g.rad(t0), g.ry(t0), -1, 1, 26, true, w0, overlap));
  pts.push(...edge(g, 1, t0, t1, 8));
  pts.push(...arc(g.cx, g.y(t1), g.rad(t1), g.ry(t1), 1, -1, 26, true, w1));
  return toPath(pts);
}

/** Everything inside the glass, from the floor up to the rim, including the open air above the liquid. */
export function interiorPath(g: GlassView): Path2D {
  const pts: Pt[] = [];
  pts.push(...edge(g, -1, 1, 0, 10));
  pts.push(...arc(g.cx, g.y(0), g.rad(0), g.ry(0), -1, 1, 20, true));
  pts.push(...edge(g, 1, 0, 1, 10));
  pts.push(...arc(g.cx, g.y(1), g.rad(1), g.ry(1), 1, -1, 24, false));
  return toPath(pts);
}

function outerPath(g: GlassView): Path2D {
  const w = g.wall;
  const pts: Pt[] = [];
  pts.push(...edge(g, -1, 1, 0, 10, w));
  pts.push(...arc(g.cx, g.y(0), g.rad(0) + w, g.ry(0) + w * 0.4, -1, 1, 20, true, undefined, g.spec.base * g.s));
  pts.push(...edge(g, 1, 0, 1, 10, w));
  pts.push(...arc(g.cx, g.y(1), g.rad(1) + w, g.ry(1) + w * 0.4, 1, -1, 24, false));
  return toPath(pts);
}

/** Stem, foot and the faint empty-glass body. Drawn before the liquid. */
export function drawGlassBack(ctx: CanvasRenderingContext2D, g: GlassView): void {
  const sp = g.spec;
  const s = g.s;

  // Empty bowl, so the glass reads as glass before anything is poured.
  ctx.save();
  ctx.fillStyle = 'rgba(200,225,255,0.05)';
  ctx.fill(interiorPath(g));
  ctx.restore();

  if (sp.stem > 0) {
    const topY = g.y(0) + g.ry(0) + sp.base * s - 2;
    const botY = topY + sp.stem * s;
    const sw = Math.max(2.5, sp.stemW * s);
    const grad = ctx.createLinearGradient(g.cx - sw, 0, g.cx + sw, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.10)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0.22)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(g.cx - sw * 0.8, topY);
    ctx.lineTo(g.cx + sw * 0.8, topY);
    ctx.lineTo(g.cx + sw, botY);
    ctx.lineTo(g.cx - sw, botY);
    ctx.closePath();
    ctx.fill();

    // Foot: a flattened ellipse with a bright rim.
    const fr = sp.foot * s;
    const fry = fr * PERSPECTIVE;
    const fg = ctx.createRadialGradient(g.cx, botY, 1, g.cx, botY, fr);
    fg.addColorStop(0, 'rgba(255,255,255,0.28)');
    fg.addColorStop(1, 'rgba(255,255,255,0.07)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(g.cx, botY, fr, fry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Back half of the rim.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.y(1), g.rad(1) + g.wall * 0.5, g.ry(1) + g.wall * 0.2, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
}

export interface LiquidOptions {
  /** Height of the surface at u in -1..1, in px (positive is up). */
  surface: WaveFn;
  /** Wobble of the boundary below layer i at u, used while stirring. */
  interfaceWave?: (i: number, u: number) => number;
}

/** Draws the stacked layers with a cylindrical shading pass and a lit top surface. */
export function drawLiquid(ctx: CanvasRenderingContext2D, g: GlassView, bands: Band[], opt: LiquidOptions): void {
  const live = bands.filter((b) => b.t1 - b.t0 > 1e-4);
  if (live.length === 0) return;
  const topT = live[live.length - 1].t1;
  const iw = opt.interfaceWave;

  live.forEach((b, i) => {
    const w0 = i > 0 && iw ? (u: number) => iw(i, u) : undefined;
    const w1 = i < live.length - 1 ? (iw ? (u: number) => iw(i + 1, u) : undefined) : opt.surface;
    ctx.fillStyle = rgba(b.rgb, b.a);
    ctx.fill(bandPath(g, b.t0, b.t1, w0, w1, i > 0 ? 1 : 0));
  });

  // Cylindrical shading: darker toward the sides, a soft light streak near the left edge.
  ctx.save();
  ctx.clip(bandPath(g, live[0].t0, topT, undefined, opt.surface));
  const left = g.cx - g.rad(1);
  const width = g.rad(1) * 2;
  const shade = ctx.createLinearGradient(left, 0, left + width, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.38)');
  shade.addColorStop(0.18, 'rgba(0,0,0,0.04)');
  shade.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  shade.addColorStop(0.82, 'rgba(0,0,0,0.08)');
  shade.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(left - 4, g.y(topT) - g.ry(topT) - 12, width + 8, g.y(live[0].t0) - g.y(topT) + g.ry(topT) + g.ry(live[0].t0) + 30);
  const streak = ctx.createLinearGradient(left, 0, left + width * 0.3, 0);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(left, g.y(topT), width * 0.3, g.y(live[0].t0) - g.y(topT) + g.ry(live[0].t0));
  ctx.restore();

  // Top face.
  const top = live[live.length - 1];
  const r = g.rad(topT);
  const ry = g.ry(topT);
  const yc = g.y(topT);
  const pts: Pt[] = [
    ...arc(g.cx, yc, r, ry, -1, 1, 26, true, opt.surface),
    ...arc(g.cx, yc, r, ry, 1, -1, 26, false, opt.surface),
  ];
  const face = toPath(pts);
  const lit = lighten(top.rgb, 0.22);
  const fg = ctx.createRadialGradient(g.cx - r * 0.25, yc - ry * 0.3, 1, g.cx, yc, r);
  fg.addColorStop(0, rgba(lighten(top.rgb, 0.5), Math.min(1, top.a + 0.1)));
  fg.addColorStop(1, rgba(lit, Math.min(1, top.a + 0.05)));
  ctx.fillStyle = fg;
  ctx.fill(face);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke(face);
}

/** Front wall, highlights, thick base and rim. Drawn over the liquid and ice. */
export function drawGlassFront(ctx: CanvasRenderingContext2D, g: GlassView): void {
  const sp = g.spec;
  const s = g.s;
  const outer = outerPath(g);

  const left = g.cx - g.rad(1) - g.wall;
  const body = ctx.createLinearGradient(left, 0, g.cx + g.rad(1) + g.wall, 0);
  body.addColorStop(0, 'rgba(255,255,255,0.14)');
  body.addColorStop(0.2, 'rgba(255,255,255,0.03)');
  body.addColorStop(0.8, 'rgba(255,255,255,0.03)');
  body.addColorStop(1, 'rgba(255,255,255,0.16)');
  ctx.fillStyle = body;
  ctx.fill(outer);
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.4;
  ctx.stroke(outer);

  // Thick glass floor.
  if (sp.base > 4) {
    const floor = new Path2D();
    const r0 = g.rad(0);
    const y0 = g.y(0);
    const arcTop = arc(g.cx, y0, r0, g.ry(0), -1, 1, 20, true);
    const arcBot = arc(g.cx, y0, r0 + g.wall, g.ry(0) + g.wall * 0.4, 1, -1, 20, true, undefined, sp.base * s);
    floor.moveTo(arcTop[0][0], arcTop[0][1]);
    for (const p of arcTop) floor.lineTo(p[0], p[1]);
    for (const p of arcBot) floor.lineTo(p[0], p[1]);
    floor.closePath();
    const fg = ctx.createLinearGradient(0, y0, 0, y0 + sp.base * s + g.ry(0));
    fg.addColorStop(0, 'rgba(255,255,255,0.22)');
    fg.addColorStop(1, 'rgba(180,210,255,0.12)');
    ctx.fillStyle = fg;
    ctx.fill(floor);
  }

  // Long highlights that follow the profile.
  const streak = (side: -1 | 1, k: number, width: number, alpha: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const t = 0.06 + 0.84 * (i / 16);
      const x = g.cx + side * g.rad(t) * k;
      const y = g.y(t);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, width * s);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.stroke();
  };
  streak(-1, 0.84, 5, 0.34);
  streak(-1, 0.93, 1.6, 0.22);
  streak(1, 0.86, 2.6, 0.16);

  // Rim: outer lip and inner edge.
  ctx.lineWidth = Math.max(1.2, 1.8 * Math.min(1.4, s));
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(g.cx, g.y(1), g.rad(1) + g.wall, g.ry(1) + g.wall * 0.4, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(g.cx, g.y(1), g.rad(1), g.ry(1), 0, 0, Math.PI);
  ctx.stroke();
}
