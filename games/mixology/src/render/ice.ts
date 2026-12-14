import type { IceKind } from '../data/recipes';
import type { GlassSpec } from '../game/glass';
import { clamp, easeOutCubic, mulberry32 } from '../game/color';
import { interiorPath, type GlassView } from './glassRender';

export interface Cube {
  /** Lateral position, -1 to 1 across the space the glass leaves free at that height. */
  u: number;
  /** Height of the cube centre above the floor when resting, in glass units. */
  rest: number;
  /** Edge length in glass units. */
  size: number;
  rot: number;
  phase: number;
  delay: number;
  /** 0 to 1 drop-in progress. */
  drop: number;
  landed: boolean;
}

export function makeIce(kind: IceKind, spec: GlassSpec, seed: number): Cube[] {
  if (kind === 'none') return [];
  const rnd = mulberry32(seed);
  if (kind === 'big') {
    const size = spec.rx * 0.74;
    return [{ u: -0.04, rest: spec.base * 0 + size * 0.5, size, rot: 0.06, phase: rnd() * 6, delay: 0.1, drop: 0, landed: false }];
  }
  const count = spec.kind === 'highball' ? 4 : 3;
  const perRow = spec.kind === 'highball' ? 1 : 2;
  const size = spec.rx * (spec.kind === 'highball' ? 0.8 : spec.kind === 'rocks' ? 0.6 : 0.46);
  const lift = spec.kind === 'wine' ? spec.h * 0.3 : 0;
  const cubes: Cube[] = [];
  for (let k = 0; k < count; k++) {
    const row = Math.floor(k / perRow);
    const u = perRow === 1 ? (k % 2 ? 0.14 : -0.14) : row % 2 === 0 ? (k % 2 ? 0.46 : -0.46) : 0;
    cubes.push({
      u,
      rest: lift + size * 0.5 + row * size * 0.94,
      size: size * (0.92 + rnd() * 0.16),
      rot: (rnd() - 0.5) * 0.5,
      phase: rnd() * 6,
      delay: 0.1 + k * 0.13,
      drop: 0,
      landed: false,
    });
  }
  return cubes;
}

/** Advances the drop-in animation. Calls `onLand` once per cube when it hits. */
export function updateIce(cubes: Cube[], dt: number, onLand: () => void): void {
  for (const c of cubes) {
    if (c.delay > 0) {
      c.delay -= dt;
      continue;
    }
    c.drop = Math.min(1, c.drop + dt / 0.42);
    if (c.drop >= 1 && !c.landed) {
      c.landed = true;
      onLand();
    }
  }
}

function cubePath(size: number): Path2D {
  const p = new Path2D();
  p.roundRect(-size / 2, -size / 2, size, size, size * 0.2);
  return p;
}

function drawCube(ctx: CanvasRenderingContext2D, size: number, alpha: number): void {
  const p = cubePath(size);
  const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(235,248,255,${0.62 * alpha})`);
  g.addColorStop(0.6, `rgba(200,230,250,${0.28 * alpha})`);
  g.addColorStop(1, `rgba(170,210,240,${0.4 * alpha})`);
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.strokeStyle = `rgba(255,255,255,${0.75 * alpha})`;
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.stroke(p);
  // Frosty inner square and a bright top edge.
  ctx.strokeStyle = `rgba(255,255,255,${0.4 * alpha})`;
  ctx.lineWidth = Math.max(0.8, size * 0.02);
  ctx.strokeRect(-size * 0.28, -size * 0.28, size * 0.56, size * 0.56);
  ctx.fillStyle = `rgba(255,255,255,${0.5 * alpha})`;
  ctx.fillRect(-size * 0.4, -size * 0.43, size * 0.8, size * 0.07);
}

/**
 * Cubes sit on the floor until the liquid is deep enough to lift them. The part above the surface
 * is drawn brighter than the submerged part.
 */
export function drawIce(ctx: CanvasRenderingContext2D, g: GlassView, cubes: Cube[], tSurface: number, time: number, still: boolean): void {
  if (cubes.length === 0) return;
  const s = g.s;
  const surfaceY = g.y(tSurface) + g.ry(tSurface) * 0.2;
  ctx.save();
  ctx.clip(interiorPath(g));
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;

  cubes.forEach((c, i) => {
    if (c.drop <= 0) return;
    const size = c.size * s;
    const restY = g.by - c.rest * s;
    const floatY = surfaceY - size * (0.12 + 0.06 * i);
    const bob = still ? 0 : Math.sin(time * 1.4 + c.phase) * 1.4 * s;
    let y = Math.min(restY, floatY) + (floatY < restY ? bob : 0);
    // Never poke through the rim.
    y = Math.max(y, g.y(1) + size * 0.5 - g.ry(1) * 0.2);
    const d = easeOutCubic(c.drop);
    y -= (1 - d) * (1 - d) * g.H * 0.9;

    const t = clamp((g.by - y) / g.H, 0, 1);
    const free = Math.max(0, g.rad(t) - size * 0.55);
    const x = g.cx + c.u * free;

    const paint = (alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(c.rot + (still ? 0 : Math.sin(time * 0.9 + c.phase) * 0.03));
      drawCube(ctx, size, alpha);
      ctx.restore();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W, surfaceY, W * 3, H * 3);
    ctx.clip();
    paint(0.55);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W, -H, W * 3, H + surfaceY);
    ctx.clip();
    paint(1);
    ctx.restore();
  });
  ctx.restore();
}
