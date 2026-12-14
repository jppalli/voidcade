import type { BottleShape, Ingredient } from '../data/ingredients';
import { pick } from '../i18n';
import { darken, hexToRgb, lighten, rgba } from '../game/color';

interface Dim {
  h: number;
  hw: number;
  neckHW: number;
  neckLen: number;
  shoulder: number;
  baseR: number;
  capH: number;
}

/** Bottle shapes in bottle units. The origin is the centre of the mouth and the body hangs down (+y). */
const DIMS: Record<BottleShape, Dim> = {
  tall: { h: 176, hw: 27, neckHW: 10, neckLen: 44, shoulder: 30, baseR: 6, capH: 9 },
  campari: { h: 150, hw: 31, neckHW: 12, neckLen: 26, shoulder: 26, baseR: 7, capH: 10 },
  wine: { h: 184, hw: 26, neckHW: 9.5, neckLen: 64, shoulder: 34, baseR: 6, capH: 14 },
  soda: { h: 150, hw: 25, neckHW: 9, neckLen: 38, shoulder: 26, baseR: 6, capH: 8 },
  small: { h: 116, hw: 25, neckHW: 8.5, neckLen: 26, shoulder: 20, baseR: 6, capH: 8 },
  carton: { h: 140, hw: 30, neckHW: 7, neckLen: 0, shoulder: 0, baseR: 3, capH: 6 },
};

export function bottleSize(shape: BottleShape): { w: number; h: number } {
  const d = DIMS[shape];
  return { w: d.hw * 2, h: d.h };
}

function bodyPath(shape: BottleShape): Path2D {
  const d = DIMS[shape];
  const p = new Path2D();
  if (shape === 'carton') {
    const roofH = 26;
    p.moveTo(-d.neckHW, 0);
    p.lineTo(d.neckHW, 0);
    p.lineTo(d.hw, roofH);
    p.lineTo(d.hw, d.h - d.baseR);
    p.quadraticCurveTo(d.hw, d.h, d.hw - d.baseR, d.h);
    p.lineTo(-d.hw + d.baseR, d.h);
    p.quadraticCurveTo(-d.hw, d.h, -d.hw, d.h - d.baseR);
    p.lineTo(-d.hw, roofH);
    p.closePath();
    return p;
  }
  const ny = d.neckLen;
  const sy = d.neckLen + d.shoulder;
  p.moveTo(-d.neckHW, 0);
  p.lineTo(-d.neckHW, ny);
  p.bezierCurveTo(-d.neckHW, ny + d.shoulder * 0.55, -d.hw, ny + d.shoulder * 0.25, -d.hw, sy);
  p.lineTo(-d.hw, d.h - d.baseR);
  p.quadraticCurveTo(-d.hw, d.h, -d.hw + d.baseR, d.h);
  p.lineTo(d.hw - d.baseR, d.h);
  p.quadraticCurveTo(d.hw, d.h, d.hw, d.h - d.baseR);
  p.lineTo(d.hw, sy);
  p.bezierCurveTo(d.hw, ny + d.shoulder * 0.25, d.neckHW, ny + d.shoulder * 0.55, d.neckHW, ny);
  p.lineTo(d.neckHW, 0);
  p.closePath();
  return p;
}

export interface BottleDrawOpts {
  /** Rotation applied by the caller, in radians. Needed to keep the liquid level horizontal. */
  angle: number;
  /** 0 upright, 1 fully tilted for pouring. */
  tilt: number;
  /** 0 to 1 highlight for the selected bottle. */
  glow: number;
  font: string;
}

function fitLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, base: number, font: string): { lines: string[]; size: number } {
  const words = text.split(' ');
  const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : words;
  let size = base;
  for (; size > 6; size -= 0.5) {
    ctx.font = `800 ${size}px ${font}`;
    if (Math.max(...lines.map((l) => ctx.measureText(l).width)) <= maxW) break;
  }
  return { lines, size };
}

/** Draws one bottle with its mouth at the origin. The caller translates and rotates first. */
export function drawBottle(ctx: CanvasRenderingContext2D, ing: Ingredient, opts: BottleDrawOpts): void {
  const d = DIMS[ing.bottle];
  const body = bodyPath(ing.bottle);
  const liquid = hexToRgb(ing.color);
  const open = opts.tilt > 0.25;

  ctx.save();
  if (opts.glow > 0) {
    ctx.shadowColor = `rgba(255,214,140,${0.85 * opts.glow})`;
    ctx.shadowBlur = 18 * opts.glow;
  }
  // Glass shell.
  const isCarton = ing.bottle === 'carton';
  ctx.fillStyle = isCarton ? rgba(darken(liquid, 0.1), 1) : 'rgba(210,230,225,0.16)';
  ctx.fill(body);
  ctx.restore();

  ctx.save();
  ctx.clip(body);

  if (!isCarton) {
    // Liquid keeps a level surface in world space: undo the caller's rotation, then fill below the line.
    const upright = d.neckLen + d.shoulder * 0.9;
    const pourLevel = -d.h * 0.12;
    const level = upright + (pourLevel - upright) * opts.tilt;
    ctx.save();
    ctx.rotate(-opts.angle);
    const g = ctx.createLinearGradient(0, level, 0, level + d.h);
    g.addColorStop(0, rgba(lighten(liquid, 0.12), Math.min(1, ing.alpha + 0.05)));
    g.addColorStop(1, rgba(darken(liquid, 0.18), Math.min(1, ing.alpha + 0.1)));
    ctx.fillStyle = g;
    ctx.fillRect(-d.h * 2, level, d.h * 4, d.h * 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-d.hw, level + 0.5);
    ctx.lineTo(d.hw, level + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Label.
  const labelTop = isCarton ? 40 : d.neckLen + d.shoulder * 0.7;
  const labelBot = d.h - d.baseR - (isCarton ? 14 : 8);
  ctx.fillStyle = ing.label;
  ctx.fillRect(-d.hw - 1, labelTop, d.hw * 2 + 2, labelBot - labelTop);
  ctx.fillStyle = rgba(hexToRgb(ing.labelInk), 0.55);
  ctx.fillRect(-d.hw - 1, labelTop + 3, d.hw * 2 + 2, 1.4);
  ctx.fillRect(-d.hw - 1, labelBot - 4.4, d.hw * 2 + 2, 1.4);
  const name = pick(ing.name).toUpperCase();
  const { lines, size } = fitLines(ctx, name, d.hw * 2 - 8, 11, opts.font);
  ctx.font = `800 ${size}px ${opts.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ing.labelInk;
  const cy = (labelTop + labelBot) / 2 + 1;
  lines.forEach((l, i) => ctx.fillText(l, 0, cy + (i - (lines.length - 1) / 2) * (size + 1.5)));

  // Glass shine, and a shadowed right side.
  const shine = ctx.createLinearGradient(-d.hw, 0, d.hw, 0);
  shine.addColorStop(0, 'rgba(255,255,255,0.05)');
  shine.addColorStop(0.18, 'rgba(255,255,255,0.34)');
  shine.addColorStop(0.3, 'rgba(255,255,255,0.04)');
  shine.addColorStop(0.78, 'rgba(0,0,0,0)');
  shine.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = shine;
  ctx.fillRect(-d.hw, 0, d.hw * 2, d.h);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.1;
  ctx.stroke(body);

  // Cap or cork, removed while pouring.
  if (!open) {
    ctx.fillStyle = ing.cap;
    const w = d.neckHW + 1.6;
    ctx.beginPath();
    ctx.roundRect(-w, -1, w * 2, d.capH + 2, 2.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-w + 1.5, 1, 2.2, d.capH - 2);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-d.neckHW - 1, 0);
    ctx.lineTo(d.neckHW + 1, 0);
    ctx.stroke();
  }
}
