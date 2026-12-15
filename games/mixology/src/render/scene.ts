import { INGREDIENTS, type IngredientId } from '../data/ingredients';
import { totalMl, type Recipe } from '../data/recipes';
import { GLASSES, GlassVolume, PERSPECTIVE, glassExtent } from '../game/glass';
import { clamp, hashString, hexToRgb, lerp, mixRgb, rgba, smoothstep, type RGB } from '../game/color';
import { Session, mixLayers } from '../game/session';
import { gradeFor, tolerance } from '../game/scoring';
import { pick, t } from '../i18n';
import { Background } from './background';
import { bottleSize, drawBottle } from './bottles';
import { drawFloatTexts, Particles, WaveSurface, type FloatText } from './fx';
import { drawGarnish, garnishAnchor } from './garnish';
import { drawGlassBack, drawGlassFront, drawLiquid, GlassView, type Band } from './glassRender';
import { drawIce, makeIce, updateIce, type Cube } from './ice';

export const FONT = '"Oswald", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
export const DISPLAY_FONT = FONT;

const STIR_DUR = 1.8;
const GARNISH_DUR = 0.6;
const HOLD_DUR = 0.9;

type Phase = 'pour' | 'stir' | 'garnish' | 'hold' | 'done';

interface Slot {
  ing: IngredientId;
  cx: number;
  /** 0 on the shelf, 1 in pouring position. */
  p: number;
  /** Selection highlight, 0 to 1. */
  sel: number;
}

interface Pose {
  x: number;
  y: number;
  scale: number;
  angle: number;
  e: number;
}

const fmtMl = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export class Scene {
  readonly ctx: CanvasRenderingContext2D;
  W = 0;
  H = 0;
  dpr = 1;

  session: Session | null = null;
  glass: GlassView | null = null;
  slots: Slot[] = [];
  selected: IngredientId | null = null;
  /** Bottle currently tipped over the glass, if any. */
  pouring: IngredientId | null = null;
  /** Current flow as a 0 to 1 share of the maximum rate. */
  flow01 = 0;
  phase: Phase = 'pour';
  stars = 0;
  reduced = false;
  /** Shows the "hold" bubble over the selected bottle until the first pour. */
  showHold = false;

  onIceLand?: () => void;
  onStirStart?: () => void;
  onServed?: () => void;
  onGarnish?: () => void;

  private readonly bg = new Background();
  private readonly waves = new WaveSurface();
  private readonly parts = new Particles();
  private texts: FloatText[] = [];
  private cubes: Cube[] = [];
  private time = 0;
  private phaseT = 0;
  private foam = 0;
  private bubbleAcc = 0;
  private splashAcc = 0;
  private moteAcc = 0;

  private topInset = 90;
  private leftInset = 0;
  shelfH = 160;
  private shelfTop = 0;
  private counterY = 0;
  private slotW = 80;
  private bs = 0.7;
  private baseY = 0;
  private pourScale = 0.9;

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reduced = !!mq?.matches;
    mq?.addEventListener?.('change', (e) => (this.reduced = e.matches));
  }

  // ---------------------------------------------------------------- setup

  load(session: Session, shelf: IngredientId[]): void {
    this.session = session;
    const spec = GLASSES[session.recipe.glass];
    this.glass = new GlassView(spec, new GlassVolume(spec, session.capacity));
    this.cubes = makeIce(session.recipe.ice, spec, hashString(session.recipe.id));
    this.phase = 'pour';
    this.phaseT = 0;
    this.pouring = null;
    this.selected = null;
    this.flow01 = 0;
    this.foam = 0;
    this.waves.reset();
    this.parts.clear();
    this.texts = [];
    this.slots = shelf.map((ing) => ({ ing, cx: 0, p: 0, sel: 0 }));
    this.layout();
  }

  /** Empties the glass for another go. The ice stays. */
  reset(): void {
    this.phase = 'pour';
    this.phaseT = 0;
    this.pouring = null;
    this.foam = 0;
    this.waves.reset();
    this.waves.slosh(8);
    this.parts.clear();
  }

  resize(cssW: number, cssH: number, dpr: number, topInset: number, leftInset = 0): void {
    this.W = Math.max(1, Math.floor(cssW));
    this.H = Math.max(1, Math.floor(cssH));
    this.dpr = dpr;
    this.topInset = topInset;
    this.leftInset = leftInset;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.layout();
  }

  private layout(): void {
    const { W, H } = this;
    this.shelfH = clamp(H * 0.3, 130, 260);
    this.shelfTop = H - this.shelfH;
    // Narrow screens keep a strip between the glass and the shelf for the serve button.
    this.counterY = this.shelfTop + 6 - (W < 900 ? 76 : 0);
    this.bg.resize(W, H, this.dpr, this.counterY);

    const n = Math.max(1, this.slots.length);
    this.slotW = Math.min((W * 0.96) / n, 132);
    this.bs = Math.min((this.shelfH * 0.64) / 184, (this.slotW * 0.78) / 62);
    this.pourScale = Math.min(this.bs * 1.3, W / 420);
    this.baseY = H - (this.slotW >= 86 ? 56 : 26);
    const x0 = (W - this.slotW * n) / 2;
    this.slots.forEach((s, i) => (s.cx = x0 + this.slotW * (i + 0.5)));

    const g = this.glass;
    if (g) {
      const ext = glassExtent(g.spec);
      const availH = this.counterY + 8 - this.topInset - 14;
      const availW = W - this.leftInset;
      const cx = this.leftInset + availW / 2;
      const s = clamp(Math.min(availH / (ext.height + 66), (availW * 0.36) / ext.halfWidth), 0.5, 2.8);
      g.place(cx, 0, s);
      g.place(cx, this.counterY + 12 - g.dropBelowFloor, s);
    }
  }

  slotAt(x: number, y: number): IngredientId | null {
    if (y < this.shelfTop - 6) return null;
    for (const s of this.slots) if (Math.abs(x - s.cx) <= this.slotW / 2) return s.ing;
    return null;
  }

  /** Starts the stir, garnish and presentation sequence. */
  startServe(stars: number): void {
    if (this.phase !== 'pour') return;
    this.phase = 'stir';
    this.phaseT = 0;
    this.pouring = null;
    this.stars = stars;
    this.onStirStart?.();
  }

  popText(text: string, color: string, size = 26): void {
    const g = this.glass;
    if (!g) return;
    this.texts.push({ text, x: g.cx, y: g.topY - 18, life: 1.1, max: 1.1, color, size });
  }

  sparkleAt(x: number, y: number, n: number, color = '#ffd98a'): void {
    if (this.reduced) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 130;
      this.parts.spawn({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, max: 0.7 + Math.random() * 0.5, r: 3 + Math.random() * 4, color, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6 });
    }
  }

  // --------------------------------------------------------------- update

  update(dt: number): void {
    const g = this.glass;
    const session = this.session;
    if (!g || !session) return;
    this.time += dt;
    this.waves.step(dt);
    this.parts.update(dt, 900 * Math.max(0.6, g.s));
    this.texts = this.texts.filter((f) => (f.life -= dt) > 0);
    updateIce(this.cubes, dt, () => this.onIceLand?.());

    for (const s of this.slots) {
      const target = this.pouring === s.ing && this.phase === 'pour' ? 1 : 0;
      s.p += (target - s.p) * (1 - Math.exp(-dt * 10));
      if (Math.abs(target - s.p) < 0.003) s.p = target;
      const selT = this.selected === s.ing && this.phase === 'pour' ? 1 : 0;
      s.sel += (selT - s.sel) * (1 - Math.exp(-dt * 12));
    }

    const tTop = g.vol.level(session.volume);
    const slot = this.pouring ? this.slots.find((s) => s.ing === this.pouring) : undefined;
    const streaming = !!slot && slot.p > 0.8 && this.flow01 > 0.02 && this.phase === 'pour';
    const ing = this.pouring ? INGREDIENTS[this.pouring] : null;

    if (streaming && ing) {
      this.waves.kick(Math.sin(this.time * 9) * 0.06, this.flow01 * dt * 620);
      this.splashAcc += dt * this.flow01 * (this.reduced ? 14 : 46);
      const imp = this.impact();
      const c = hexToRgb(ing.color);
      while (this.splashAcc >= 1) {
        this.splashAcc -= 1;
        const sp = Math.max(0.6, g.s);
        this.parts.spawn({
          kind: 'drop',
          x: imp.x + (Math.random() - 0.5) * 8 * sp,
          y: imp.y,
          vx: (Math.random() - 0.5) * 110 * sp,
          vy: -(70 + Math.random() * 170) * sp,
          max: 0.5 + Math.random() * 0.3,
          r: (0.9 + Math.random() * 1.6) * Math.min(1.5, sp),
          color: rgba(mixRgb(c, [255, 255, 255], 0.25), Math.min(1, ing.alpha + 0.3)),
        });
      }
    }

    // Foam builds while fizzy drinks pour and settles afterwards.
    const fizzing = streaming && !!ing?.fizz;
    this.foam = clamp(this.foam + (fizzing ? this.flow01 * dt * 1.4 : -dt * 0.22), 0, 1);

    // Rising bubbles in any fizzy drink.
    if (session.volume > 1) {
      let fizzMl = 0;
      for (const l of session.layers) if (INGREDIENTS[l.ing].fizz) fizzMl += l.ml;
      const share = fizzMl / session.volume;
      this.bubbleAcc += dt * (share * 26 + (fizzing ? 30 : 0)) * (this.reduced ? 0.4 : 1);
      while (this.bubbleAcc >= 1 && tTop > 0.05) {
        this.bubbleAcc -= 1;
        const t0 = 0.02 + Math.random() * Math.max(0.01, tTop - 0.06);
        const u = (Math.random() * 2 - 1) * 0.85;
        this.parts.spawn({
          kind: 'bubble',
          x: g.cx + u * g.rad(t0),
          y: g.y(t0),
          vx: (Math.random() - 0.5) * 6,
          vy: -(26 + Math.random() * 36) * g.s,
          max: 6,
          r: (0.7 + Math.random() * 1.7) * Math.min(1.6, g.s),
        });
      }
    }
    const yTop = g.y(tTop);
    for (const p of this.parts.list) {
      if (p.kind === 'bubble' && p.y < yTop) p.life = 0;
    }

    // Floating dust in the spotlight.
    this.moteAcc += dt * 3;
    while (this.moteAcc >= 1 && !this.reduced) {
      this.moteAcc -= 1;
      this.parts.spawn({
        kind: 'mote',
        x: g.cx + (Math.random() - 0.5) * this.W * 0.6,
        y: g.topY + Math.random() * (g.floorY - g.topY),
        vx: (Math.random() - 0.5) * 8,
        vy: -4 - Math.random() * 8,
        max: 5 + Math.random() * 4,
        r: 0.7 + Math.random() * 1.2,
        color: '#ffe2b8',
      });
    }

    // Serve sequence.
    if (this.phase !== 'pour' && this.phase !== 'done') {
      this.phaseT += dt;
      if (this.phase === 'stir') {
        const k = this.phaseT / STIR_DUR;
        this.waves.kick(Math.sin(this.time * 14) * 0.7, dt * 120 * Math.sin(clamp(k, 0, 1) * Math.PI));
        if (this.phaseT >= STIR_DUR) this.next('garnish');
      } else if (this.phase === 'garnish') {
        if (this.phaseT >= GARNISH_DUR) {
          this.next('hold');
          this.waves.slosh(5);
          this.celebrate(g);
          this.onGarnish?.();
        }
      } else if (this.phase === 'hold' && this.phaseT >= HOLD_DUR) {
        this.next('done');
        this.onServed?.();
      }
    }
  }

  private next(p: Phase): void {
    this.phase = p;
    this.phaseT = 0;
  }

  /**
   * Serve moment, scaled by stars: the garnish expresses a mist of orange oil
   * over the drink, the rim rings and glints like a toast, and a perfect serve
   * adds a burst of Campari red, orange and cream confetti.
   */
  private celebrate(g: GlassView): void {
    const stars = this.stars;
    const s = Math.max(0.6, g.s);
    const a = garnishAnchor(g);
    const y1 = g.y(1);
    const cut = this.reduced ? 3 : 1;

    // Citrus mist sprayed from the garnish across the surface.
    const mist = Math.ceil((14 + stars * 8) / cut);
    for (let i = 0; i < mist; i++) {
      const ang = Math.PI + (Math.random() - 0.35) * 0.9;
      const v = (90 + Math.random() * 160) * s;
      this.parts.spawn({ kind: 'drop', x: a.x, y: a.y - 6 * s, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 60 * s, max: 0.35 + Math.random() * 0.35, r: (0.7 + Math.random() * 1.2) * s, color: Math.random() < 0.7 ? 'rgba(255,170,40,0.85)' : 'rgba(255,236,190,0.9)' });
    }
    if (stars === 0) return;

    // Toast: a ring off the rim and a shine on the glass.
    this.parts.spawn({ kind: 'ring', x: g.cx, y: y1, r: g.rad(1), squash: g.ry(1) / g.rad(1), max: 0.7, color: '#fff3e0' });
    this.parts.spawn({ kind: 'glint', x: g.cx - g.rad(1) * 0.62, y: y1 - g.ry(1) * 0.5, r: 24 * s, max: 0.7, rot: 0.2, color: '#fffaf0' });
    if (stars >= 2) {
      this.parts.spawn({ kind: 'ring', x: g.cx, y: y1, r: g.rad(1) * 1.02, squash: g.ry(1) / g.rad(1), max: 1.0, color: '#ffb347' });
      this.parts.spawn({ kind: 'glint', x: a.x + 4 * s, y: a.y - 24 * s, r: 22 * s, max: 0.8, rot: -0.1, color: '#ffe6b0' });
    }
    this.sparkleAt(g.cx, g.topY + 8, stars * 6, '#ffd98a');
    if (stars < 3) return;

    // Perfect serve: confetti fans up from both sides of the rim.
    const colors = ['#c8102e', '#e3173a', '#ff9a10', '#ffd98a', '#fff3e0'];
    const n = Math.ceil(40 / cut);
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ang = -Math.PI / 2 + side * (0.25 + Math.random() * 0.6);
      const v = 220 + Math.random() * 280;
      this.parts.spawn({ kind: 'conf', x: g.cx + side * g.rad(1) * 0.9, y: y1, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, max: 1.6 + Math.random() * 0.8, r: 2.5 + Math.random() * 2.5, color: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
    }
  }

  private impact(): { x: number; y: number } {
    const g = this.glass!;
    const tTop = g.vol.level(this.session!.volume);
    return { x: g.cx, y: g.y(tTop) + g.ry(tTop) * 0.1 - this.waves.at(0) * g.s };
  }

  // ----------------------------------------------------------------- draw

  private pose(slot: Slot): Pose {
    const g = this.glass!;
    const size = bottleSize(INGREDIENTS[slot.ing].bottle);
    const e = smoothstep(0, 1, slot.p);
    const lift = slot.sel * 7;
    const rx = slot.cx;
    const ry = this.baseY - size.h * this.bs - lift;
    const minX = g.cx - g.rad(1) * 0.1;
    const px = Math.max(minX, Math.min(g.cx + g.rad(1) * 0.55 + 14 * this.pourScale, this.W - size.h * this.pourScale * 0.92));
    const py = g.topY - 12 * this.pourScale;
    const flowTilt = 0.3 * this.flow01 * e;
    return {
      x: lerp(rx, px, e),
      y: lerp(ry, py, e) - Math.sin(Math.PI * e) * 24,
      scale: lerp(this.bs, this.pourScale, e),
      angle: -e * (1.72 + flowTilt),
      e,
    };
  }

  private bands(): Band[] {
    const session = this.session!;
    const g = this.glass!;
    const mixed = mixLayers(session.layers);
    const m = this.phase === 'pour' ? 0 : this.phase === 'stir' ? smoothstep(0.08, 0.92, this.phaseT / STIR_DUR) : 1;
    const out: Band[] = [];
    let cum = 0;
    for (const l of session.layers) {
      const t0 = g.vol.level(cum);
      cum += l.ml;
      const t1 = g.vol.level(cum);
      const ing = INGREDIENTS[l.ing];
      const rgb = mixRgb(hexToRgb(ing.color), mixed.rgb, m);
      out.push({ t0, t1, rgb, a: lerp(ing.alpha, mixed.alpha, m) });
    }
    return out;
  }

  draw(): void {
    const ctx = this.ctx;
    const g = this.glass;
    const session = this.session;
    if (!g || !session) return;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);

    const bands = this.bands();
    const tTop = g.vol.level(session.volume);
    const mixed = mixLayers(session.layers);

    this.bg.drawBack(ctx, this.time, { x: g.cx, y: (g.topY + g.floorY) / 2, r: this.H * 0.7 }, this.reduced);
    this.drawCounterGlow(ctx, g, mixed.rgb, session.volume / session.capacity);

    // Glass, liquid, ice.
    drawGlassBack(ctx, g);
    const s = g.s;
    const stirK = this.phase === 'stir' ? this.phaseT / STIR_DUR : 0;
    const stirEnv = Math.sin(clamp(stirK, 0, 1) * Math.PI);
    const phase = stirK * 22;
    drawLiquid(ctx, g, bands, {
      surface: (u) => this.waves.at(u) * s + (stirEnv > 0 ? Math.sin(u * 4.2 + phase) * 1.3 * s * stirEnv : 0),
      interfaceWave: stirEnv > 0 ? (i, u) => Math.sin(u * 3.4 + phase + i * 1.9) * 4.2 * s * stirEnv : undefined,
    });
    if (this.foam > 0.02 && session.volume > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.34 * this.foam})`;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.y(tTop), g.rad(tTop) * 0.97, g.ry(tTop) * 0.97, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawIce(ctx, g, this.cubes, tTop, this.time, this.reduced);

    this.drawStream(ctx);
    drawGlassFront(ctx, g);

    if (this.phase === 'garnish' || this.phase === 'hold' || this.phase === 'done') {
      drawGarnish(ctx, session.recipe.garnish, g, this.phase === 'garnish' ? this.phaseT / GARNISH_DUR : 1);
    }
    if (this.phase === 'stir') this.drawSpoon(ctx, g, stirK);

    if (this.phase === 'pour') {
      if (session.mode === 'guided') this.drawTarget(ctx, g, session);
      else this.drawRuler(ctx, g, session);
    }

    this.drawShelf(ctx);
    this.parts.draw(ctx);
    drawFloatTexts(ctx, this.texts, DISPLAY_FONT);
    this.bg.drawVignette(ctx);
  }

  private drawCounterGlow(ctx: CanvasRenderingContext2D, g: GlassView, rgb: RGB, fill: number): void {
    const y = g.floorY - 1;
    const fr = Math.max(g.rad(0.5), g.spec.foot * g.s) * 1.25;
    // Contact shadow.
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(g.cx, y, fr * 0.8, fr * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Light that passes through the drink and lands on the counter.
    if (fill > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = fr * 1.8;
      const gr = ctx.createRadialGradient(g.cx + r * 0.25, y + 4, 0, g.cx + r * 0.25, y + 4, r);
      gr.addColorStop(0, rgba(rgb, 0.38 * Math.min(1, fill + 0.2)));
      gr.addColorStop(1, rgba(rgb, 0));
      ctx.translate(0, y);
      ctx.scale(1, 0.26);
      ctx.translate(0, -y);
      ctx.fillStyle = gr;
      ctx.fillRect(g.cx - r * 1.2, y - r * 1.2, r * 3, r * 2.4);
      ctx.restore();
    }
  }

  private drawStream(ctx: CanvasRenderingContext2D): void {
    if (!this.pouring || this.phase !== 'pour') return;
    const slot = this.slots.find((s) => s.ing === this.pouring);
    if (!slot || slot.p < 0.8 || this.flow01 < 0.02) return;
    const g = this.glass!;
    const ing = INGREDIENTS[slot.ing];
    const pose = this.pose(slot);
    const out = { x: Math.sin(pose.angle), y: -Math.cos(pose.angle) };
    const sx = pose.x + out.x * 4 * pose.scale;
    const sy = pose.y + out.y * 4 * pose.scale;
    const imp = this.impact();
    const base = (2.6 + 7 * this.flow01) * Math.max(0.7, pose.scale / 0.8);
    const c = hexToRgb(ing.color);
    const col = rgba(c, clamp(ing.alpha + 0.25, 0.55, 1));
    const N = 22;

    const pass = (width: number, style: string, offset: number) => {
      ctx.strokeStyle = style;
      ctx.lineCap = 'round';
      let px = sx;
      let py = sy;
      for (let i = 1; i <= N; i++) {
        const k = i / N;
        const wob = this.reduced ? 0 : Math.sin(this.time * 34 + k * 9) * 0.7 * this.flow01;
        const x = sx + (imp.x - sx) * k + wob + offset * (1 - k * 0.3);
        const y = sy + (imp.y - sy) * k * k;
        ctx.lineWidth = Math.max(1, width * (1 - 0.28 * k));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
        px = x;
        py = y;
      }
    };
    pass(base, col, 0);
    pass(base * 0.36, 'rgba(255,255,255,0.42)', -base * 0.18);

    // Ripples where the stream lands.
    const r0 = g.rad(g.vol.level(this.session!.volume)) * 0.55;
    for (let i = 0; i < 2; i++) {
      const ph = (this.time * 1.6 + i * 0.5) % 1;
      const r = r0 * (0.15 + ph * 0.85);
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - ph) * this.flow01})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(imp.x, imp.y, r, r * PERSPECTIVE * 1.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawSpoon(ctx: CanvasRenderingContext2D, g: GlassView, k: number): void {
    const a = smoothstep(0, 0.1, k) * (1 - smoothstep(0.9, 1, k));
    if (a <= 0) return;
    const s = g.s;
    const tc = 0.3;
    const phi = k * Math.PI * 2 * 3.6;
    const rr = g.rad(tc) * 0.5;
    const tipX = g.cx + Math.cos(phi) * rr;
    const tipY = g.y(tc) + Math.sin(phi) * g.ry(tc) * 0.9;
    const topX = g.cx + g.rad(1) * 1.05 + 26 * s;
    const topY = g.topY - 70 * Math.max(0.7, s);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineCap = 'round';
    const lg = ctx.createLinearGradient(topX, topY, tipX, tipY);
    lg.addColorStop(0, '#f2f4f7');
    lg.addColorStop(1, '#aab3bd');
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4.6 * Math.max(0.7, s);
    ctx.beginPath();
    ctx.moveTo(topX + 1.5, topY + 1.5);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = lg;
    ctx.lineWidth = 3.2 * Math.max(0.7, s);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#dfe5ea';
    ctx.beginPath();
    ctx.ellipse(tipX, tipY, 6 * Math.max(0.7, s), 4 * Math.max(0.7, s), 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, ink: string): void {
    ctx.save();
    ctx.font = `700 13px ${FONT}`;
    const w = ctx.measureText(text).width + 18;
    const h = 24;
    x = Math.max(x, w + 6);
    ctx.fillStyle = 'rgba(18,8,10,0.82)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - w, y - h / 2, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x - w / 2, y + 0.5);
    ctx.restore();
  }

  /** Guided mode: dashed line where the selected ingredient should end, with a live readout. */
  private drawTarget(ctx: CanvasRenderingContext2D, g: GlassView, session: Session): void {
    const sel = this.selected;
    const step = session.recipe.steps.find((st) => st.ing === sel);
    if (!sel || !step) return;
    const poured = session.poured(sel);
    const markVol = session.volume - poured + step.ml;
    if (markVol > session.capacity + 0.01) return;
    const tm = g.vol.level(markVol);
    const grade = gradeFor(step.ml, poured);
    const over = poured > step.ml + tolerance(step.ml);
    const color = over ? '#ff6b6b' : grade === 'perfect' ? '#7be0a6' : '#ffd98a';

    const y = g.y(tm);
    const r = g.rad(tm);
    const ry = g.ry(tm);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -this.time * 12;
    ctx.beginPath();
    ctx.ellipse(g.cx, y, r, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(g.cx - r - g.wall - 12, y + ry * 0.2);
    ctx.lineTo(g.cx - r - g.wall + 1, y + ry * 0.2);
    ctx.stroke();
    ctx.restore();

    const py = clamp(y + ry * 0.2, g.topY + 14, g.floorY - 14);
    this.pill(ctx, `${poured.toFixed(1)} / ${fmtMl(step.ml)} ${t('ml')}`, g.cx - r - g.wall - 16, py, color, '#fff6ea');
  }

  /** Memory mode: a plain millilitre ruler on the glass and no targets. */
  private drawRuler(ctx: CanvasRenderingContext2D, g: GlassView, session: Session): void {
    const cap = session.capacity;
    const minor = cap <= 140 ? 5 : 10;
    const major = minor === 5 ? 30 : 50;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,240,220,0.55)';
    ctx.fillStyle = 'rgba(255,240,220,0.7)';
    ctx.font = `600 10.5px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let ml = minor; ml <= cap; ml += minor) {
      const tt = g.vol.level(ml);
      const isMajor = ml % major === 0;
      const x = g.cx - g.rad(tt) - g.wall - 3;
      const y = g.y(tt) + g.ry(tt) * 0.2;
      ctx.lineWidth = isMajor ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (isMajor ? 12 : 6), y);
      ctx.stroke();
      if (isMajor) ctx.fillText(String(ml), x - 16, y);
    }
    ctx.restore();
  }

  private drawShelf(ctx: CanvasRenderingContext2D): void {
    const session = this.session!;
    const showNames = this.slotW >= 86;
    const labelSize = clamp(this.slotW * 0.14, 10, 13);

    for (const slot of this.slots) {
      const ing = INGREDIENTS[slot.ing];
      const size = bottleSize(ing.bottle);

      // Shadow on the counter and a pool of light under the selected bottle.
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(slot.cx, this.baseY + 2, size.w * this.bs * 0.62, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (slot.sel > 0.02) {
        ctx.fillStyle = `rgba(255,214,150,${0.22 * slot.sel})`;
        ctx.beginPath();
        ctx.ellipse(slot.cx, this.baseY + 2, size.w * this.bs * 1.0, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Name plaques and fill meters under each slot.
    for (const slot of this.slots) {
      const ing = INGREDIENTS[slot.ing];
      const step = session.recipe.steps.find((st) => st.ing === slot.ing);
      const chosen = slot.sel > 0.5;
      if (showNames) {
        ctx.font = `700 ${labelSize}px ${FONT}`;
        const name = pick(ing.name).toUpperCase();
        const w = Math.min(this.slotW - 6, ctx.measureText(name).width + 18);
        const x = slot.cx - w / 2;
        const y = this.baseY + 8;
        ctx.fillStyle = chosen ? '#c8102e' : 'rgba(10,8,8,0.85)';
        ctx.strokeStyle = chosen ? '#c8102e' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = chosen ? 2 : 1.5;
        ctx.beginPath();
        ctx.rect(x, y, w, 21);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = chosen ? '#ffffff' : 'rgba(255,255,255,0.72)';
        ctx.fillText(name, slot.cx, y + 11.5, w - 10);
      }
      if (session.mode === 'guided' && step) {
        const w = Math.min(this.slotW * 0.66, 76);
        const poured = session.poured(slot.ing);
        const ratio = clamp(poured / step.ml, 0, 1);
        const grade = gradeFor(step.ml, poured);
        const col = poured <= 0 ? '#ffd98a' : grade === 'perfect' ? '#7be0a6' : poured > step.ml ? '#ff6b6b' : '#ffd98a';
        const y = this.baseY + (showNames ? 35 : 12);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.roundRect(slot.cx - w / 2 - 1.5, y - 1.5, w + 3, 10, 5);
        ctx.fill();
        if (ratio > 0) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(slot.cx - w / 2, y, Math.max(7, w * ratio), 7, 3.5);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(slot.cx - w / 2 + 3, y + 1.2, Math.max(2, w * ratio - 6), 1.6);
        }
      }
    }

    // Bottles. The one in the air is drawn last so it sits on top.
    const order = [...this.slots].sort((a, b) => a.p - b.p);
    for (const slot of order) {
      const ing = INGREDIENTS[slot.ing];
      const pose = this.pose(slot);
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);
      ctx.scale(pose.scale, pose.scale);
      const pulse = this.reduced ? 1 : 0.8 + 0.2 * Math.sin(this.time * 4);
      drawBottle(ctx, ing, { angle: pose.angle, tilt: pose.e, glow: slot.sel * pulse, font: FONT });
      ctx.restore();
    }

    // First-time prompt: a speech bubble that bobs over the bottle to hold.
    if (this.showHold && this.phase === 'pour' && !this.pouring && session.mode === 'guided') {
      const slot = this.slots.find((s) => s.ing === this.selected);
      if (slot) {
        const pose = this.pose(slot);
        const bob = this.reduced ? 0 : Math.sin(this.time * 5) * 4;
        const label = t('holdBubble');
        ctx.save();
        ctx.font = `700 18px ${FONT}`;
        const w = ctx.measureText(label).width + 30;
        const h = 36;
        const x = clamp(pose.x - w / 2, 6, this.W - w - 6);
        const y = pose.y - 22 - h + bob;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#c8102e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.moveTo(pose.x - 8, y + h - 1);
        ctx.lineTo(pose.x, y + h + 11);
        ctx.lineTo(pose.x + 8, y + h - 1);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(pose.x - 7, y + h - 4, 14, 6);
        ctx.fillStyle = '#c8102e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + w / 2, y + h / 2 + 1);
        ctx.restore();
      }
    }
  }
}

// ------------------------------------------------------------------ previews

/** Draws a finished drink on a small canvas for the menu cards. */
export function renderPreview(canvas: HTMLCanvasElement, recipe: Recipe): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 140;
  const h = canvas.clientHeight || 160;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const spec = GLASSES[recipe.glass];
  const total = totalMl(recipe);
  const vol = new GlassVolume(spec, Math.round(total * 1.3));
  const g = new GlassView(spec, vol);
  const ext = glassExtent(spec);
  const s = Math.min((h - 14) / (ext.height + 66), (w - 16) / 2 / ext.halfWidth);
  g.place(w / 2, 0, s);
  g.place(w / 2, h - 10 - g.dropBelowFloor, s);

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(g.cx, g.floorY - 1, Math.max(g.rad(0.5), spec.foot * s) * 1.1, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const layers = recipe.steps.map((st) => ({ ing: st.ing, ml: st.ml }));
  const mixed = mixLayers(layers);
  const level = vol.level(total);
  drawGlassBack(ctx, g);
  drawLiquid(ctx, g, [{ t0: 0, t1: level, rgb: mixed.rgb, a: mixed.alpha }], { surface: () => 0 });
  const cubes = makeIce(recipe.ice, spec, hashString(recipe.id));
  for (const c of cubes) c.drop = 1;
  drawIce(ctx, g, cubes, level, 0, true);
  drawGlassFront(ctx, g);
  drawGarnish(ctx, recipe.garnish, g, 1);
}
