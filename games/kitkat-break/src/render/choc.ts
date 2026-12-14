import type { Cell, Flavor } from '../game/pieces';

export interface Palette {
  light: string;
  base: string;
  dark: string;
  face: string;
  edge: string;
}

export const PALETTE: Record<Flavor, Palette> = {
  milk: { light: '#a8693e', base: '#7c4424', dark: '#4e2813', face: '#8d522f', edge: '#331709' },
  dark: { light: '#8a5638', base: '#5a3221', dark: '#33180d', face: '#6a3c27', edge: '#1c0b05' },
  white: { light: '#fff6e2', base: '#f0ddb8', dark: '#cdb084', face: '#f7e8c9', edge: '#9c7f52' },
  ruby: { light: '#f7a3b6', base: '#dc6a84', dark: '#a7425b', face: '#e77d95', edge: '#74263a' },
  matcha: { light: '#bad884', base: '#8fb057', dark: '#62843a', face: '#9fc066', edge: '#43602a' },
  caramel: { light: '#f4bd6c', base: '#d18f3e', dark: '#9a6020', face: '#de9f4f', edge: '#66400f' },
};

export const WAFER = { base: '#e8c07a', stripe: '#b8843f' };

export interface Joins {
  t: boolean;
  r: boolean;
  b: boolean;
  l: boolean;
}

export const NO_JOINS: Joins = { t: false, r: false, b: false, l: false };

/**
 * One square of chocolate. Sides joined to the same bar run edge to edge with a moulded groove,
 * so a placed piece reads as one bar split into fingers.
 */
export function drawCell(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flavor: Flavor, j: Joins = NO_JOINS): void {
  const p = PALETTE[flavor];
  const g = s * 0.05;
  const rad = s * 0.16;
  const x0 = x + (j.l ? 0 : g);
  const y0 = y + (j.t ? 0 : g);
  const x1 = x + s - (j.r ? 0 : g);
  const y1 = y + s - (j.b ? 0 : g);
  const radii = [!j.t && !j.l ? rad : 0, !j.t && !j.r ? rad : 0, !j.b && !j.r ? rad : 0, !j.b && !j.l ? rad : 0];

  const body = ctx.createLinearGradient(0, y0, 0, y1);
  body.addColorStop(0, p.light);
  body.addColorStop(0.42, p.base);
  body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, radii);
  ctx.fill();

  // Raised finger face, lit from the top-left.
  const fi = s * 0.17;
  const fr = s * 0.1;
  const fx = x + fi;
  const fy = y + fi;
  const fw = s - fi * 2;
  ctx.fillStyle = p.face;
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, fw, fr);
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.strokeStyle = p.light;
  ctx.beginPath();
  ctx.moveTo(fx + fr, fy);
  ctx.lineTo(fx + fw - fr, fy);
  ctx.moveTo(fx, fy + fr);
  ctx.lineTo(fx, fy + fw - fr);
  ctx.stroke();
  ctx.strokeStyle = p.dark;
  ctx.beginPath();
  ctx.moveTo(fx + fr, fy + fw);
  ctx.lineTo(fx + fw - fr, fy + fw);
  ctx.moveTo(fx + fw, fy + fr);
  ctx.lineTo(fx + fw, fy + fw - fr);
  ctx.stroke();

  // Grooves between fingers of the same bar: shadow on this side, highlight on the next.
  const gw = Math.max(1, s * 0.04);
  ctx.fillStyle = p.edge;
  if (j.r) ctx.fillRect(x + s - gw, y0 + s * 0.04, gw, y1 - y0 - s * 0.08);
  if (j.b) ctx.fillRect(x0 + s * 0.04, y + s - gw, x1 - x0 - s * 0.08, gw);
  ctx.fillStyle = p.light;
  if (j.l) ctx.fillRect(x, y0 + s * 0.04, gw * 0.7, y1 - y0 - s * 0.08);
  if (j.t) ctx.fillRect(x0 + s * 0.04, y, x1 - x0 - s * 0.08, gw * 0.7);

  // Lit rim keeps dark chocolate readable on the dark board.
  ctx.strokeStyle = p.light;
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, radii);
  ctx.stroke();
  ctx.globalAlpha /= 0.55;
}

export function joinsFor(cells: readonly Cell[]): Joins[] {
  const set = new Set(cells.map((c) => c.join(',')));
  const has = (r: number, c: number) => set.has(`${r},${c}`);
  return cells.map(([r, c]) => ({ t: has(r - 1, c), r: has(r, c + 1), b: has(r + 1, c), l: has(r, c - 1) }));
}

export function drawPiece(ctx: CanvasRenderingContext2D, cells: readonly Cell[], x: number, y: number, s: number, flavor: Flavor): void {
  const joins = joinsFor(cells);
  cells.forEach(([r, c], i) => drawCell(ctx, x + c * s, y + r * s, s, flavor, joins[i]));
}

/** Half of a snapped square, centred on the origin, with the wafer showing on the broken side. */
export function drawHalf(ctx: CanvasRenderingContext2D, s: number, flavor: Flavor, side: -1 | 1): void {
  const p = PALETTE[flavor];
  const w = s * 0.46;
  const h = s * 0.9;
  const x0 = -w / 2;
  const y0 = -h / 2;
  const grd = ctx.createLinearGradient(0, y0, 0, -y0);
  grd.addColorStop(0, p.light);
  grd.addColorStop(0.45, p.base);
  grd.addColorStop(1, p.dark);
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.roundRect(x0, y0, w, h, side < 0 ? [s * 0.14, 0, 0, s * 0.14] : [0, s * 0.14, s * 0.14, 0]);
  ctx.fill();
  // Wafer layers on the cut face.
  const ww = s * 0.13;
  const wx = side < 0 ? w / 2 - ww : x0;
  ctx.fillStyle = WAFER.base;
  ctx.fillRect(wx, y0 + s * 0.08, ww, h - s * 0.16);
  ctx.fillStyle = WAFER.stripe;
  for (let k = 1; k <= 4; k++) ctx.fillRect(wx, y0 + s * 0.08 + ((h - s * 0.16) * k) / 5 - s * 0.012, ww, s * 0.024);
}

/** A real KitKat finger, long and thin, with the name pressed into it. Used on the home screen. */
export function drawFinger(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, flavor: Flavor, font: string): void {
  const p = PALETTE[flavor];
  const body = ctx.createLinearGradient(x, 0, x + w, 0);
  body.addColorStop(0, p.light);
  body.addColorStop(0.35, p.base);
  body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w * 0.22);
  ctx.fill();
  const inset = w * 0.16;
  ctx.fillStyle = p.face;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, w * 0.14);
  ctx.fill();
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `700 ${w * 0.4}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = p.light;
  ctx.fillText('KITKAT', -1, -1);
  ctx.fillStyle = p.dark;
  ctx.fillText('KITKAT', 1, 1);
  ctx.fillStyle = p.face;
  ctx.fillText('KITKAT', 0, 0);
  ctx.restore();
}

/** Home-screen loop: a four-finger bar that snaps in two, shows its wafer, and closes again. */
export function startHero(canvas: HTMLCanvasElement, font: string, reduced: () => boolean): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let raf = 0;
  let crumbs: { x: number; y: number; vx: number; vy: number; s: number; c: string; life: number }[] = [];
  let lastSnap = -1;
  const t0 = performance.now();
  let prev = t0;
  const frame = (now: number) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const fw = Math.min(W / 6.2, H / 4.6);
    const fh = fw * 3.5;
    const gap = fw * 0.16;
    const total = fw * 4 + gap * 3;
    const cycle = 3.4;
    const t = reduced() ? 0.5 : ((now - t0) / 1000) % cycle;
    const k = t < 1.2 ? 0 : t < 1.4 ? (t - 1.2) / 0.2 : t < 2.6 ? 1 : t < 3.1 ? 1 - (t - 2.6) / 0.5 : 0;
    const e = 1 - Math.pow(1 - k, 3);
    const snapCycle = Math.floor((now - t0) / 1000 / cycle);
    if (!reduced() && t >= 1.2 && t < 1.3 && snapCycle !== lastSnap) {
      lastSnap = snapCycle;
      for (let i = 0; i < 16; i++) {
        crumbs.push({
          x: 0,
          y: (Math.random() - 0.3) * fh * 0.5,
          vx: (Math.random() - 0.5) * fw * 5,
          vy: -Math.random() * fw * 5,
          s: fw * (0.05 + Math.random() * 0.08),
          c: Math.random() < 0.4 ? WAFER.base : PALETTE.milk.base,
          life: 1.1,
        });
      }
    }

    ctx.save();
    ctx.translate(W / 2, H / 2 + (reduced() ? 0 : Math.sin(now / 900) * fw * 0.08));
    ctx.rotate(-0.16);
    // Shadow under the bar.
    ctx.fillStyle = 'rgba(60,0,10,0.28)';
    ctx.beginPath();
    ctx.ellipse(fw * 0.3, fh * 0.62, total * 0.62, fw * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    const half = (side: -1 | 1) => {
      ctx.save();
      ctx.translate(side * e * fw * 0.55, -e * fw * 0.35 * (side > 0 ? 1 : 0.4));
      ctx.rotate(side * e * 0.14);
      const x0 = side < 0 ? -total / 2 : gap / 2;
      // Base web joining the two fingers of this half.
      ctx.fillStyle = PALETTE.milk.dark;
      ctx.beginPath();
      ctx.roundRect(x0, fh / 2 - fw * 0.5, fw * 2 + gap, fw * 0.5, fw * 0.12);
      ctx.fill();
      for (let i = 0; i < 2; i++) drawFinger(ctx, x0 + i * (fw + gap), -fh / 2, fw, fh, 'milk', font);
      if (e > 0.05) {
        // Wafer on the broken edge of the web.
        const wx = side < 0 ? x0 + fw * 2 + gap - fw * 0.08 : x0 - fw * 0.02;
        ctx.globalAlpha = Math.min(1, e * 2);
        ctx.fillStyle = WAFER.base;
        ctx.fillRect(wx, fh / 2 - fw * 0.5, fw * 0.1, fw * 0.5);
        ctx.fillStyle = WAFER.stripe;
        ctx.fillRect(wx, fh / 2 - fw * 0.32, fw * 0.1, fw * 0.04);
        ctx.fillRect(wx, fh / 2 - fw * 0.18, fw * 0.1, fw * 0.04);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };
    half(-1);
    half(1);

    for (const c of crumbs) {
      c.life -= dt;
      c.vy += fw * 14 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 2));
      ctx.fillStyle = c.c;
      ctx.fillRect(c.x - c.s / 2, c.y - c.s / 2, c.s, c.s);
    }
    ctx.globalAlpha = 1;
    crumbs = crumbs.filter((c) => c.life > 0);
    ctx.restore();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
