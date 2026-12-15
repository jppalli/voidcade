import type { GarnishKind } from '../data/recipes';
import { easeOutBack, clamp } from '../game/color';
import type { GlassView } from './glassRender';

/** Where the garnish hooks onto the glass: the right-hand edge of the rim. */
export function garnishAnchor(g: GlassView): { x: number; y: number } {
  return { x: g.cx + g.rad(1), y: g.y(1) };
}

/**
 * Draws the garnish slotted onto the rim edge, half inside and half outside the
 * glass, so it reads as hooked on rather than floating over the drink.
 * `p` runs 0 to 1 as it drops into place.
 */
export function drawGarnish(ctx: CanvasRenderingContext2D, kind: GarnishKind, g: GlassView, p: number): void {
  if (p <= 0) return;
  const s = Math.max(0.5, g.s);
  const e = easeOutBack(clamp(p, 0, 1));
  const a = garnishAnchor(g);
  const fall = (1 - e) * 80 * s;
  const swing = (1 - e) * -0.5;
  ctx.save();
  ctx.globalAlpha = clamp(p * 3, 0, 1);
  if (kind === 'orange-peel') {
    // The twist hooks over the rim and drapes down the outside.
    ctx.translate(a.x - 24 * s, a.y - fall);
    ctx.rotate(swing);
    peel(ctx, s);
  } else {
    ctx.translate(a.x, a.y - fall);
    ctx.rotate(swing);
    if (kind === 'orange-slice') slice(ctx, g, s);
    else pineapple(ctx, s);
  }
  ctx.restore();
  // Once seated, the front lip of the rim crosses the fruit, selling the notch.
  if (kind !== 'orange-peel' && p > 0.75) rimLip(ctx, g, clamp((p - 0.75) * 4, 0, 1));
}

/** Redraws the short stretch of front rim and wall that passes in front of the fruit. */
function rimLip(ctx: CanvasRenderingContext2D, g: GlassView, k: number): void {
  const r = g.rad(1);
  const y1 = g.y(1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(255,255,255,${0.55 * k})`;
  ctx.lineWidth = Math.max(1.2, g.wall * 0.8);
  ctx.beginPath();
  ctx.ellipse(g.cx, y1, r, g.ry(1), 0, -0.05, 0.42);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * k})`;
  ctx.lineWidth = Math.max(1, g.wall * 0.6);
  ctx.beginPath();
  ctx.moveTo(g.cx + r, y1);
  ctx.lineTo(g.cx + g.rad(0.9), g.y(0.9));
  ctx.stroke();
  ctx.restore();
}

function slice(ctx: CanvasRenderingContext2D, g: GlassView, s: number): void {
  const R = clamp(g.rad(1) * 0.6, 26 * s, 34 * s);
  // Lean slightly outward and drop the flat edge below the rim so the glass
  // wall passes through the slit.
  ctx.rotate(0.2);
  ctx.translate(R * 0.05, R * 0.3);
  // Soft shadow along the cut edge.
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 2, R, R * 0.12, 0, 0, Math.PI * 2);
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
  // Wedge straddles the rim edge, leaning outward a touch.
  ctx.rotate(0.14);
  ctx.translate(0, 6 * s);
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
