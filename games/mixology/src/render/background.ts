import { mulberry32 } from '../game/color';

interface Bokeh {
  x: number;
  y: number;
  r: number;
  hue: number;
  speed: number;
  phase: number;
}

/** Dark back bar with warm lights, a wooden counter and a vignette. The static layers are baked once per resize. */
export class Background {
  private readonly base = document.createElement('canvas');
  private readonly vig = document.createElement('canvas');
  private bokeh: Bokeh[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  counterY = 0;

  resize(w: number, h: number, dpr: number, counterY: number): void {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.counterY = counterY;
    this.bakeBase();
    this.bakeVignette();
    const rnd = mulberry32(7);
    this.bokeh = Array.from({ length: 18 }, () => ({
      x: rnd() * w,
      y: rnd() * counterY * 0.8,
      r: (0.03 + rnd() * 0.07) * Math.min(w, h) + 10,
      hue: 346 + rnd() * 22,
      speed: 0.05 + rnd() * 0.12,
      phase: rnd() * Math.PI * 2,
    }));
  }

  private bakeBase(): void {
    const { w, h, dpr, counterY } = this;
    this.base.width = Math.max(1, Math.round(w * dpr));
    this.base.height = Math.max(1, Math.round(h * dpr));
    const c = this.base.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    const wall = c.createLinearGradient(0, 0, 0, counterY);
    wall.addColorStop(0, '#0d0204');
    wall.addColorStop(0.55, '#3a0711');
    wall.addColorStop(1, '#1c0307');
    c.fillStyle = wall;
    c.fillRect(0, 0, w, counterY);

    // Back-bar shelves with bottle silhouettes.
    const rnd = mulberry32(11);
    const shelfYs = [counterY * 0.3, counterY * 0.56];
    for (const sy of shelfYs) {
      let x = -10;
      while (x < w + 10) {
        const bw = 14 + rnd() * 18;
        const bh = (38 + rnd() * 52) * Math.min(1.2, counterY / 520);
        const tint = rnd();
        c.fillStyle = tint > 0.7 ? 'rgba(200,16,46,0.5)' : tint > 0.4 ? 'rgba(70,20,26,0.6)' : 'rgba(20,6,9,0.85)';
        c.beginPath();
        c.roundRect(x, sy - bh, bw, bh, [bw * 0.35, bw * 0.35, 2, 2]);
        c.fill();
        c.fillStyle = 'rgba(255,220,180,0.07)';
        c.fillRect(x + bw * 0.2, sy - bh + 6, 1.6, bh - 12);
        x += bw + 4 + rnd() * 16;
      }
      // Shelf plank with a warm LED strip beneath it.
      c.fillStyle = '#0d0507';
      c.fillRect(0, sy, w, 5);
      const led = c.createLinearGradient(0, sy + 5, 0, sy + 30);
      led.addColorStop(0, 'rgba(255,80,90,0.3)');
      led.addColorStop(1, 'rgba(255,80,90,0)');
      c.fillStyle = led;
      c.fillRect(0, sy + 5, w, 25);
    }

    // Counter top.
    const top = c.createLinearGradient(0, counterY, 0, h);
    top.addColorStop(0, '#2a2324');
    top.addColorStop(0.35, '#141011');
    top.addColorStop(1, '#050304');
    c.fillStyle = top;
    c.fillRect(0, counterY, w, h - counterY);
    c.strokeStyle = 'rgba(255,255,255,0.025)';
    c.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const y = counterY + rnd() * (h - counterY);
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 10, w * 0.7, y + (rnd() - 0.5) * 10, w, y + (rnd() - 0.5) * 6);
      c.stroke();
    }
    const edge = c.createLinearGradient(0, counterY - 4, 0, counterY + 6);
    edge.addColorStop(0, 'rgba(0,0,0,0.5)');
    edge.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    edge.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = edge;
    c.fillRect(0, counterY - 4, w, 10);
  }

  private bakeVignette(): void {
    const { w, h, dpr } = this;
    this.vig.width = Math.max(1, Math.round(w * dpr));
    this.vig.height = Math.max(1, Math.round(h * dpr));
    const c = this.vig.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = Math.hypot(w, h) * 0.6;
    const g = c.createRadialGradient(w / 2, h * 0.45, r * 0.35, w / 2, h * 0.45, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  drawBack(ctx: CanvasRenderingContext2D, time: number, spot: { x: number; y: number; r: number }, still: boolean): void {
    ctx.drawImage(this.base, 0, 0, this.w, this.h);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.bokeh) {
      const dx = still ? 0 : Math.sin(time * b.speed + b.phase) * 14;
      const dy = still ? 0 : Math.cos(time * b.speed * 0.8 + b.phase) * 8;
      const pulse = still ? 0.8 : 0.65 + 0.35 * Math.sin(time * b.speed * 2 + b.phase);
      const g = ctx.createRadialGradient(b.x + dx, b.y + dy, 0, b.x + dx, b.y + dy, b.r);
      g.addColorStop(0, `hsla(${b.hue},95%,62%,${0.13 * pulse})`);
      g.addColorStop(0.7, `hsla(${b.hue},95%,55%,${0.05 * pulse})`);
      g.addColorStop(1, `hsla(${b.hue},95%,50%,0)`);
      ctx.fillStyle = g;
      ctx.fillRect(b.x + dx - b.r, b.y + dy - b.r, b.r * 2, b.r * 2);
    }
    // Spotlight on the glass and the pool of light on the counter.
    const sg = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, spot.r);
    sg.addColorStop(0, 'rgba(255,225,215,0.2)');
    sg.addColorStop(0.55, 'rgba(255,90,100,0.08)');
    sg.addColorStop(1, 'rgba(255,90,100,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(spot.x - spot.r, spot.y - spot.r, spot.r * 2, spot.r * 2);
    ctx.restore();
  }

  drawVignette(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.vig, 0, 0, this.w, this.h);
  }
}
