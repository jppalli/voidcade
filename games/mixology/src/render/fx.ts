import { clamp } from '../game/color';

/** 1D water surface: a row of columns coupled to their neighbours. Heights are in glass units. */
export class WaveSurface {
  readonly n = 44;
  private readonly h = new Float32Array(this.n);
  private readonly v = new Float32Array(this.n);

  step(dt: number): void {
    const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
    const d = dt / sub;
    const { n, h, v } = this;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < n; i++) {
        const l = h[i === 0 ? 0 : i - 1];
        const r = h[i === n - 1 ? n - 1 : i + 1];
        const acc = 620 * (l + r - 2 * h[i]) - 38 * h[i] - 3.2 * v[i];
        v[i] += acc * d;
      }
      for (let i = 0; i < n; i++) h[i] += v[i] * d;
    }
  }

  /** Pushes the surface down around u (-1..1). */
  kick(u: number, amount: number): void {
    const i = Math.round(((clamp(u, -1, 1) + 1) / 2) * (this.n - 1));
    this.v[i] -= amount;
    if (i > 0) this.v[i - 1] -= amount * 0.5;
    if (i < this.n - 1) this.v[i + 1] -= amount * 0.5;
  }

  /** Tilts the whole surface, for a slosh when the glass is bumped. */
  slosh(amount: number): void {
    for (let i = 0; i < this.n; i++) this.v[i] += amount * ((i / (this.n - 1)) * 2 - 1);
  }

  at(u: number): number {
    const f = ((clamp(u, -1, 1) + 1) / 2) * (this.n - 1);
    const i = Math.min(this.n - 2, Math.floor(f));
    return this.h[i] + (this.h[i + 1] - this.h[i]) * (f - i);
  }

  reset(): void {
    this.h.fill(0);
    this.v.fill(0);
  }
}

/** `ring` is an expanding rim ellipse (r = half-width, squash = height ratio); `glint` is a four-ray shine. */
export type ParticleKind = 'drop' | 'spark' | 'bubble' | 'mote' | 'conf' | 'ring' | 'glint';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  rot: number;
  vr: number;
  squash: number;
}

export class Particles {
  list: Particle[] = [];
  readonly cap = 420;

  spawn(p: Partial<Particle> & { kind: ParticleKind; x: number; y: number }): void {
    if (this.list.length >= this.cap) this.list.shift();
    this.list.push({
      vx: 0,
      vy: 0,
      life: 1,
      max: 1,
      r: 2,
      color: '#fff',
      rot: 0,
      vr: 0,
      squash: 1,
      ...p,
    });
    const last = this.list[this.list.length - 1];
    last.life = last.max = p.max ?? p.life ?? 1;
  }

  update(dt: number, gravity: number): void {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'drop' || p.kind === 'conf') {
        p.vy += gravity * dt * (p.kind === 'conf' ? 0.35 : 1);
        if (p.kind === 'conf') p.vx *= 1 - 0.8 * dt;
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  clear(): void {
    this.list.length = 0;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const k = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'drop') {
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bubble') {
        ctx.globalAlpha = 0.55 * Math.min(1, k * 3);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = k;
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        const r = p.r * (0.4 + 0.6 * k);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rr = i % 2 === 0 ? r : r * 0.28;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'ring') {
        const grow = 1 + (1 - k) * 0.4;
        ctx.globalAlpha = 0.7 * k * k;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 0.6 + 2.4 * k;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * grow, p.r * p.squash * grow, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'glint') {
        const env = Math.sin(k * Math.PI);
        const r = p.r * env;
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.6);
        glow.addColorStop(0, `rgba(255,240,215,${0.7 * env})`);
        glow.addColorStop(1, 'rgba(255,240,215,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(p.rot);
        ctx.globalAlpha = env;
        ctx.fillStyle = p.color;
        for (let i = 0; i < 4; i++) {
          const len = i % 2 === 0 ? r : r * 0.55;
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(-r * 0.06, 0);
          ctx.lineTo(0, -len);
          ctx.lineTo(r * 0.06, 0);
          ctx.closePath();
          ctx.fill();
        }
      } else if (p.kind === 'mote') {
        ctx.globalAlpha = 0.5 * Math.sin(k * Math.PI);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
      }
      ctx.restore();
    }
  }
}

export interface FloatText {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export function drawFloatTexts(ctx: CanvasRenderingContext2D, list: FloatText[], font: string): void {
  for (const f of list) {
    const k = clamp(f.life / f.max, 0, 1);
    const pop = 1 + 0.25 * Math.max(0, 1 - (1 - k) * 8);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    ctx.translate(f.x, f.y - (1 - k) * 36);
    ctx.scale(pop, pop);
    ctx.font = `700 ${f.size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,6,8,0.85)';
    ctx.strokeText(f.text, 0, 0);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, 0, 0);
    ctx.restore();
  }
}
