import type { GarnishKind } from '../data/recipes';
import { easeOutBack, clamp } from '../game/color';
import type { GlassView } from './glassRender';

/** Draws the garnish perched on the rim. `p` runs 0 to 1 as it drops into place. */
export function drawGarnish(ctx: CanvasRenderingContext2D, kind: GarnishKind, g: GlassView, p: number): void {
  if (p <= 0) return;
  const s = Math.max(0.5, g.s);
  const e = easeOutBack(p);
  const ax = g.cx + g.rad(1) * 0.58;
  const ay = g.y(1) + g.ry(1) * 0.6;
  ctx.save();
  ctx.globalAlpha = clamp(p * 3, 0, 1);
  ctx.translate(ax, ay - (1 - e) * 70 * s);
  if (kind === 'orange-slice') slice(ctx, g, s);
  else if (kind === 'orange-peel') peel(ctx, s);
  else pineapple(ctx, s);
  ctx.restore();
}

function slice(ctx: CanvasRenderingContext2D, g: GlassView, s: number): void {
  const R = Math.min(g.rad(1) * 0.62, 36 * s);
  ctx.rotate(-0.32);
  // Soft shadow where the slice meets the glass.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 3, R * 1.02, R * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  const half = (r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  };
  half(R, '#f08a00');
  half(R * 0.92, '#fff0c2');
  const flesh = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.86);
  flesh.addColorStop(0, '#ffc43a');
  flesh.addColorStop(1, '#ff9a10');
  half(R * 0.86, flesh);

  ctx.strokeStyle = 'rgba(255,240,200,0.9)';
  ctx.lineWidth = Math.max(1, R * 0.045);
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (Math.PI * i) / 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
    ctx.stroke();
  }
  // Juicy highlights.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const a of [-2.5, -1.9, -1.2, -0.6]) {
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, R * 0.05, R * 0.1, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function peel(ctx: CanvasRenderingContext2D, s: number): void {
  const draw = (w: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6 * s, -2 * s);
    ctx.bezierCurveTo(16 * s, -52 * s, 52 * s, -14 * s, 32 * s, 18 * s);
    ctx.bezierCurveTo(24 * s, 32 * s, 8 * s, 28 * s, 14 * s, 14 * s);
    ctx.stroke();
  };
  draw(6.5 * s, '#d56a00');
  draw(4.6 * s, '#ff9a14');
  draw(1.4 * s, 'rgba(255,230,160,0.8)');
}

function pineapple(ctx: CanvasRenderingContext2D, s: number): void {
  // Leaves first so the wedge overlaps their base.
  const leaf = (rot: number, len: number, color: string) => {
    ctx.save();
    ctx.translate(0, -8 * s);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-7 * s, -len * 0.5, 0, -len);
    ctx.quadraticCurveTo(7 * s, -len * 0.5, 0, 0);
    ctx.fill();
    ctx.restore();
  };
  leaf(-0.7, 46 * s, '#2f7a2e');
  leaf(0.7, 46 * s, '#2f7a2e');
  leaf(-0.3, 58 * s, '#3f9a3a');
  leaf(0.3, 58 * s, '#3f9a3a');
  leaf(0, 64 * s, '#4cae44');

  const R = 30 * s;
  const wedge = new Path2D();
  wedge.moveTo(-R, -4 * s);
  wedge.quadraticCurveTo(0, -16 * s, R, -4 * s);
  wedge.quadraticCurveTo(R * 0.8, R * 1.1, -R * 0.1, R * 1.05);
  wedge.quadraticCurveTo(-R * 0.9, R * 0.9, -R, -4 * s);
  ctx.fillStyle = '#e8b21d';
  ctx.fill(wedge);
  ctx.save();
  ctx.clip(wedge);
  const g = ctx.createLinearGradient(0, -8 * s, 0, R);
  g.addColorStop(0, '#ffe36a');
  g.addColorStop(1, '#f4bf2a');
  ctx.fillStyle = g;
  ctx.translate(2 * s, 4 * s);
  ctx.scale(0.88, 0.86);
  ctx.fill(wedge);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,100,0,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke(wedge);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9 * s, 2 * s);
    ctx.lineTo(i * 7 * s, R * 0.7);
    ctx.stroke();
  }
}
