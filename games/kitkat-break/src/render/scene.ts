import { N, type Lines } from '../game/board';
import type { BreakResult, Game, PlaceResult } from '../game/game';
import type { Flavor, Piece } from '../game/pieces';
import { drawCell, drawHalf, drawPiece, PALETTE, WAFER, type Joins } from './choc';

export const FONT = '"Oswald", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function wrapText(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
}

interface TrayItem {
  piece: Piece;
  index: number;
  /** Centre of the slot. */
  cx: number;
  cy: number;
  slotW: number;
  /** Cell size the piece is drawn at in the tray. */
  ts: number;
}

interface Drag {
  index: number;
  id: number;
  px: number;
  py: number;
  /** Where the piece was grabbed, in cells from its top-left. */
  u: number;
  v: number;
  lift: number;
}

interface Ghost {
  r: number;
  c: number;
  valid: boolean;
  lines: Lines;
}

interface Particle {
  kind: 'crumb' | 'half' | 'spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  max: number;
  delay: number;
  size: number;
  color: string;
  flavor: Flavor;
  side: -1 | 1;
  vertical: boolean;
}

export interface TextLine {
  text: string;
  /** Font size as a fraction of a cell. */
  size: number;
  color?: string;
}

/** A stack of lines shown over the board centre. Only one is on screen at a time. */
interface Banner {
  lines: TextLine[];
  /** Seconds since it appeared. */
  age: number;
  life: number;
  /** Game over and tutorial messages: they replace anything else and can't be replaced by a clear. */
  big: boolean;
  /** Set when a newer banner pushes this one out: seconds of fade left. */
  out?: number;
}

const BANNER_FADE = 0.16;
export const GOLD = '#ffe08a';

/** First-time tutorial overlay: a caption plus a looping finger that shows the move. */
export interface Coach {
  text: string;
  /** Show a finger dragging tray piece `index` to board cell r, c. */
  drag?: { index: number; r: number; c: number };
  /** Show a finger tapping tray piece `index`. */
  tap?: number;
}

/** Tray pieces glide to new slots and fly back when dropped somewhere invalid. */
interface TrayAnim {
  x: number;
  y: number;
  s: number;
  born: number;
  /** Set while flying back from a failed drop. */
  back?: { x: number; y: number; s: number; t: number };
}

export class Scene {
  readonly ctx: CanvasRenderingContext2D;
  W = 1;
  H = 1;
  dpr = 1;
  game: Game | null = null;
  reduced = false;

  S = 48;
  bx = 0;
  by = 0;
  boardPx = 384;
  trayTop = 0;
  trayH = 0;

  drag: Drag | null = null;
  ghost: Ghost | null = null;
  /** Keyboard play: the chosen tray piece and where it would go. */
  kbIndex = -1;
  kbCursor = { r: 3, c: 3 };
  coach: Coach | null = null;
  private coachT = 0;

  private time = 0;
  private shake = 0;
  private overK = 0;
  private parts: Particle[] = [];
  private texts: Banner[] = [];
  private pops = new Map<number, number>();
  private anims = new Map<number, TrayAnim>();
  private readonly bg = document.createElement('canvas');
  private readonly panel = document.createElement('canvas');

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reduced = !!mq?.matches;
    mq?.addEventListener?.('change', (e) => (this.reduced = e.matches));
  }

  setGame(game: Game): void {
    this.game = game;
    this.drag = null;
    this.ghost = null;
    this.kbIndex = -1;
    this.parts = [];
    this.texts = [];
    this.pops.clear();
    this.anims.clear();
    this.overK = 0;
    this.shake = 0;
  }

  resize(w: number, h: number, dpr: number, topInset: number, bottomInset: number): void {
    this.W = Math.max(1, Math.floor(w));
    this.H = Math.max(1, Math.floor(h));
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);

    const avail = this.H - topInset - bottomInset;
    this.boardPx = Math.floor(Math.min(this.W - 28, avail / 1.46, 620));
    this.S = this.boardPx / N;
    this.bx = Math.round((this.W - this.boardPx) / 2);
    this.by = Math.round(topInset + Math.max(4, (avail - this.boardPx * 1.46) / 2));
    this.trayTop = this.by + this.boardPx + this.boardPx * 0.06;
    this.trayH = this.boardPx * 0.4;
    this.bake();
  }

  /** Background and empty board are static, so they are drawn once per resize. */
  private bake(): void {
    const { W, H, dpr } = this;
    this.bg.width = Math.round(W * dpr);
    this.bg.height = Math.round(H * dpr);
    const c = this.bg.getContext('2d')!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e2062c');
    g.addColorStop(1, '#a3001c');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // Wrapper-style diagonal stripes, kept faint so the board reads first.
    c.save();
    c.globalAlpha = 0.035;
    c.strokeStyle = '#fff';
    c.lineWidth = 26;
    for (let x = -H; x < W + H; x += 90) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + H, H);
      c.stroke();
    }
    c.restore();

    const pad = this.S * 0.22;
    const P = this.boardPx + pad * 2;
    // Board and tray sit on deep wine panels with frosted cells so every flavour stands out from the red.
    c.save();
    c.shadowColor = 'rgba(60,0,10,0.45)';
    c.shadowBlur = this.S * 0.6;
    c.shadowOffsetY = this.S * 0.14;
    c.fillStyle = '#8a0b21';
    c.beginPath();
    c.roundRect(this.bx - pad, this.by - pad, P, P, this.S * 0.4);
    c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(255,214,222,0.16)';
    c.beginPath();
    c.roundRect(this.bx - pad, this.trayTop, P, this.trayH, this.S * 0.4);
    c.fill();
    c.restore();

    this.panel.width = Math.round(P * dpr);
    this.panel.height = Math.round(P * dpr);
    const p = this.panel.getContext('2d')!;
    p.setTransform(dpr, 0, 0, dpr, 0, 0);
    p.fillStyle = '#8a0b21';
    p.beginPath();
    p.roundRect(0, 0, P, P, this.S * 0.4);
    p.fill();
    for (let r = 0; r < N; r++) {
      for (let col = 0; col < N; col++) {
        const x = pad + col * this.S + this.S * 0.06;
        const y = pad + r * this.S + this.S * 0.06;
        const s = this.S * 0.88;
        p.fillStyle = 'rgba(255,214,222,0.2)';
        p.beginPath();
        p.roundRect(x, y, s, s, this.S * 0.16);
        p.fill();
        p.fillStyle = 'rgba(80,0,16,0.22)';
        p.fillRect(x + this.S * 0.1, y, s - this.S * 0.2, Math.max(1, this.S * 0.05));
      }
    }
  }

  // ------------------------------------------------------------ tray

  trayItems(): TrayItem[] {
    const tray = this.game?.tray ?? [];
    const n = Math.max(3, tray.length);
    const slotW = this.boardPx / n;
    const x0 = this.bx + (this.boardPx - slotW * tray.length) / 2;
    const cy = this.trayTop + this.trayH / 2;
    return tray.map((piece, index) => {
      const ts = Math.min(this.S * 0.62, (slotW - 14) / piece.w, (this.trayH - 14) / piece.h);
      return { piece, index, cx: x0 + slotW * (index + 0.5), cy, slotW, ts };
    });
  }

  hitTray(x: number, y: number): number {
    if (y < this.trayTop - this.S * 0.4 || y > this.trayTop + this.trayH + this.S * 0.6) return -1;
    for (const it of this.trayItems()) if (Math.abs(x - it.cx) <= it.slotW / 2) return it.index;
    return -1;
  }

  startDrag(index: number, px: number, py: number, touch: boolean): void {
    const it = this.trayItems()[index];
    if (!it) return;
    const p = it.piece;
    const a = this.anims.get(p.id);
    const left = a ? a.x : it.cx - (p.w * it.ts) / 2;
    const top = a ? a.y : it.cy - (p.h * it.ts) / 2;
    const u = clamp((px - left) / it.ts, 0, p.w);
    const v = clamp((py - top) / it.ts, 0, p.h);
    this.drag = { index, id: p.id, px, py, u, v, lift: touch ? this.S * 1.5 : 0 };
    this.kbIndex = -1;
    this.updateGhost();
  }

  moveDrag(px: number, py: number): void {
    if (!this.drag) return;
    this.drag.px = px;
    this.drag.py = py;
    this.updateGhost();
  }

  private dragTopLeft(): { x: number; y: number } {
    const d = this.drag!;
    return { x: d.px - d.u * this.S, y: d.py - d.v * this.S - d.lift };
  }

  private updateGhost(): void {
    const g = this.game;
    if (!g) return;
    let piece: Piece | undefined;
    let r: number;
    let c: number;
    if (this.drag) {
      piece = g.tray[this.drag.index];
      const tl = this.dragTopLeft();
      r = Math.round((tl.y - this.by) / this.S);
      c = Math.round((tl.x - this.bx) / this.S);
    } else if (this.kbIndex >= 0) {
      piece = g.tray[this.kbIndex];
      r = this.kbCursor.r;
      c = this.kbCursor.c;
    } else {
      this.ghost = null;
      return;
    }
    if (!piece) {
      this.ghost = null;
      return;
    }
    // Only show a preview once the piece is over the board.
    if (r < -1 || c < -1 || r + piece.h > N + 1 || c + piece.w > N + 1) {
      this.ghost = null;
      return;
    }
    const valid = g.board.canPlace(piece, r, c);
    this.ghost = { r, c, valid, lines: valid ? g.board.linesIf(piece, r, c) : { rows: [], cols: [] } };
  }

  /** Ends a drag. Returns where to place the piece, or null after sending it back to the tray. */
  endDrag(): { index: number; r: number; c: number } | null {
    const d = this.drag;
    const ghost = this.ghost;
    this.drag = null;
    this.ghost = null;
    if (!d) return null;
    if (ghost?.valid) return { index: d.index, r: ghost.r, c: ghost.c };
    const tl = { x: d.px - d.u * this.S, y: d.py - d.v * this.S - d.lift };
    const a = this.anims.get(d.id);
    if (a) a.back = { x: tl.x, y: tl.y, s: this.S, t: 0 };
    return null;
  }

  cancelDrag(): void {
    this.drag = null;
    this.ghost = null;
  }

  setKeyboard(index: number): void {
    this.kbIndex = index;
    this.updateGhost();
  }

  moveCursor(dr: number, dc: number): void {
    const p = this.game?.tray[this.kbIndex];
    if (!p) return;
    this.kbCursor.r = clamp(this.kbCursor.r + dr, 0, N - p.h);
    this.kbCursor.c = clamp(this.kbCursor.c + dc, 0, N - p.w);
    this.updateGhost();
  }

  clampCursor(): void {
    this.moveCursor(0, 0);
  }

  // ---------------------------------------------------------- effects

  onPlaced(res: PlaceResult): void {
    const now = this.time;
    for (const [dr, dc] of res.piece.cells) this.pops.set((res.r + dr) * N + (res.c + dc), now);
    this.anims.delete(res.piece.id);
    if (res.cleared.length === 0) return;

    const cx = res.c + res.piece.w / 2;
    const cy = res.r + res.piece.h / 2;
    const S = this.S;
    const lines = res.lines.rows.length + res.lines.cols.length;
    for (const cl of res.cleared) {
      const x = this.bx + (cl.c + 0.5) * S;
      const y = this.by + (cl.r + 0.5) * S;
      const delay = this.reduced ? 0 : Math.hypot(cl.c + 0.5 - cx, cl.r + 0.5 - cy) * 0.028;
      const vertical = !cl.inRow;
      for (const side of [-1, 1] as const) {
        const spread = (70 + Math.random() * 90) * (S / 48);
        this.parts.push({
          kind: 'half',
          x: x + (vertical ? 0 : side * S * 0.22),
          y: y + (vertical ? side * S * 0.22 : 0),
          vx: vertical ? (Math.random() - 0.5) * 60 : side * spread,
          vy: vertical ? side * spread * 0.6 - 220 * (S / 48) : -(160 + Math.random() * 160) * (S / 48),
          rot: vertical ? Math.PI / 2 : 0,
          vr: side * (3 + Math.random() * 5),
          life: 0.95,
          max: 0.95,
          delay,
          size: S,
          color: '',
          flavor: cl.tile.flavor,
          side,
          vertical,
        });
      }
      const crumbs = this.reduced ? 1 : 4;
      for (let i = 0; i < crumbs; i++) {
        this.parts.push({
          kind: 'crumb',
          x,
          y,
          vx: (Math.random() - 0.5) * 320 * (S / 48),
          vy: -(80 + Math.random() * 260) * (S / 48),
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 10,
          life: 0.8 + Math.random() * 0.4,
          max: 1.2,
          delay,
          size: S * (0.06 + Math.random() * 0.08),
          color: Math.random() < 0.45 ? WAFER.base : PALETTE[cl.tile.flavor].dark,
          flavor: cl.tile.flavor,
          side: 1,
          vertical: false,
        });
      }
    }
    if (!this.reduced) this.shake = Math.min(1, this.shake + 0.35 + lines * 0.2);
  }

  onBroken(res: BreakResult): void {
    // Halves start where the original piece was and glide to their own slots.
    const it = this.trayItems();
    const a = this.anims.get(res.original.id);
    const s = it[res.index]?.ts ?? this.S * 0.6;
    const left = a ? a.x : (it[res.index]?.cx ?? this.W / 2) - (res.original.w * s) / 2;
    const top = a ? a.y : (it[res.index]?.cy ?? this.trayTop) - (res.original.h * s) / 2;
    res.halves.forEach((h, k) => {
      let r0 = Infinity;
      let c0 = Infinity;
      for (const [r, c] of res.parts[k]) {
        r0 = Math.min(r0, r);
        c0 = Math.min(c0, c);
      }
      this.anims.set(h.id, { x: left + c0 * s, y: top + r0 * s, s, born: -1 });
    });
    this.anims.delete(res.original.id);
    const x = left + (res.original.w * s) / 2;
    const y = top + (res.original.h * s) / 2;
    for (let i = 0; i < (this.reduced ? 3 : 12); i++) {
      this.parts.push({
        kind: 'crumb',
        x,
        y,
        vx: (Math.random() - 0.5) * 260,
        vy: -(60 + Math.random() * 200),
        rot: 0,
        vr: 6,
        life: 0.7,
        max: 0.7,
        delay: 0,
        size: s * (0.08 + Math.random() * 0.08),
        color: Math.random() < 0.5 ? WAFER.base : PALETTE[res.original.flavor].dark,
        flavor: res.original.flavor,
        side: 1,
        vertical: false,
      });
    }
  }

  /** Shakes a tray piece that can't be broken. */
  nudge(index: number): void {
    const p = this.game?.tray[index];
    const a = p && this.anims.get(p.id);
    if (a) a.x += this.S * 0.25;
  }

  /**
   * Shows a message over the board. A newer message fades the current one out quickly instead of
   * stacking on top of it. While a big message (game over, tutorial) is up, normal ones are dropped.
   */
  banner(lines: TextLine[], opts: { big?: boolean; life?: number } = {}): void {
    const big = !!opts.big;
    if (!big && this.texts.some((b) => b.big && b.out === undefined)) return;
    for (const b of this.texts) if (b.out === undefined) b.out = BANNER_FADE;
    this.texts.push({ lines, age: 0, life: opts.life ?? 1.15, big });
  }

  clearBanners(): void {
    this.texts = [];
  }

  boardCenter(): { x: number; y: number } {
    return { x: this.bx + this.boardPx / 2, y: this.by + this.boardPx / 2 };
  }

  cellCenter(r: number, c: number): { x: number; y: number } {
    return { x: this.bx + (c + 0.5) * this.S, y: this.by + (r + 0.5) * this.S };
  }

  // ----------------------------------------------------------- update

  update(dt: number): void {
    this.time += dt;
    // The finger loop restarts after each drag, so it never starts mid-gesture.
    this.coachT = this.drag ? 0 : this.coachT + dt;
    this.shake *= Math.exp(-dt * 9);
    if (this.game?.over) this.overK = Math.min(1, this.overK + dt * 1.5);

    const gravity = 1500 * (this.S / 48);
    for (const p of this.parts) {
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const b of this.texts) {
      b.age += dt;
      if (b.out !== undefined) b.out -= dt;
    }
    this.texts = this.texts.filter((b) => (b.out === undefined ? b.age < b.life : b.out > 0));

    // Glide tray pieces toward their slots.
    const k = 1 - Math.exp(-dt * 14);
    const live = new Set<number>();
    for (const it of this.trayItems()) {
      const p = it.piece;
      live.add(p.id);
      const tx = it.cx - (p.w * it.ts) / 2;
      const ty = it.cy - (p.h * it.ts) / 2;
      let a = this.anims.get(p.id);
      if (!a) {
        a = { x: tx, y: ty, s: it.ts, born: this.time };
        this.anims.set(p.id, a);
      }
      if (a.born < 0) a.born = this.time - 1;
      if (a.back) {
        a.back.t += dt / 0.22;
        if (a.back.t >= 1) a.back = undefined;
      }
      a.x += (tx - a.x) * k;
      a.y += (ty - a.y) * k;
      a.s += (it.ts - a.s) * k;
    }
    for (const id of this.anims.keys()) if (!live.has(id)) this.anims.delete(id);
  }

  // ------------------------------------------------------------- draw

  draw(): void {
    const ctx = this.ctx;
    const g = this.game;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.drawImage(this.bg, 0, 0, this.W, this.H);
    if (!g) return;

    ctx.save();
    if (this.shake > 0.01) {
      const a = this.shake * this.S * 0.09;
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    }
    const pad = this.S * 0.22;
    ctx.drawImage(this.panel, this.bx - pad, this.by - pad, this.boardPx + pad * 2, this.boardPx + pad * 2);
    this.drawBoard(g);
    this.drawGhost(g);
    if (this.overK > 0) {
      ctx.fillStyle = `rgba(50,0,10,${0.5 * this.overK})`;
      ctx.beginPath();
      ctx.roundRect(this.bx - pad, this.by - pad, this.boardPx + pad * 2, this.boardPx + pad * 2, this.S * 0.4);
      ctx.fill();
    }
    this.drawTray(g);
    ctx.restore();

    this.drawCoach(g);
    this.drawDragged(g);
    this.drawParticles();
    this.drawTexts();
  }

  private drawCoach(g: Game): void {
    const co = this.coach;
    if (!co || g.over) return;
    const ctx = this.ctx;
    const S = this.S;

    // Caption over the empty top rows of the board.
    ctx.save();
    ctx.font = `700 ${Math.round(S * 0.46)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const lines = wrapText(ctx, co.text.toUpperCase(), this.boardPx * 0.86);
    const lh = S * 0.62;
    const cx = this.bx + this.boardPx / 2;
    const y0 = this.by + S * 1.5 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => {
      ctx.lineWidth = S * 0.12;
      ctx.strokeStyle = '#5a0012';
      ctx.strokeText(ln, cx, y0 + i * lh);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ln, cx, y0 + i * lh);
    });
    ctx.restore();

    if (this.drag) return;
    const items = this.trayItems();
    if (co.drag) {
      const it = items[co.drag.index];
      if (!it) return;
      const p = it.piece;
      const tx = this.bx + co.drag.c * S;
      const ty = this.by + co.drag.r * S;
      // Dashed outline where the piece should go.
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(this.time * 5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, S * 0.05);
      ctx.setLineDash([S * 0.14, S * 0.1]);
      for (const [r, c] of p.cells) {
        ctx.beginPath();
        ctx.roundRect(tx + c * S + S * 0.08, ty + r * S + S * 0.08, S * 0.84, S * 0.84, S * 0.16);
        ctx.stroke();
      }
      ctx.restore();

      const T = 2.2;
      const t = (this.coachT % T) / T;
      const mv = easeInOut((t - 0.18) / 0.5);
      const sx = it.cx - (p.w * it.ts) / 2;
      const sy = it.cy - (p.h * it.ts) / 2;
      const s = it.ts + (S - it.ts) * mv;
      const x = sx + (tx - sx) * mv;
      const y = sy + (ty - sy) * mv;
      const fade = t < 0.1 ? t / 0.1 : t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.14) : 1;
      if (mv > 0) {
        ctx.save();
        ctx.globalAlpha = 0.6 * fade;
        drawPiece(ctx, p.cells, x, y, s, p.flavor);
        ctx.restore();
      }
      this.drawTouch(x + (p.w * s) / 2, y + (p.h * s) / 2 + S * 0.3, fade, t > 0.12 && t < 0.76);
    } else if (co.tap !== undefined) {
      const it = items[co.tap];
      if (!it) return;
      const T = 1.3;
      const t = (this.coachT % T) / T;
      const x = it.cx;
      const y = it.cy;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.8;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, S * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, S * (0.3 + 0.7 * easeOut(t)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      this.drawTouch(x, y + S * 0.1, 1, t < 0.25);
    }
  }

  /** A fingertip: a soft white disc that shrinks a little while pressed. */
  private drawTouch(x: number, y: number, alpha: number, pressed: boolean): void {
    if (alpha <= 0) return;
    const ctx = this.ctx;
    const r = this.S * (pressed ? 0.26 : 0.31);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(60,0,10,0.45)';
    ctx.shadowBlur = this.S * 0.25;
    ctx.shadowOffsetY = this.S * 0.06;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(2, this.S * 0.05);
    ctx.beginPath();
    ctx.arc(x, y, r + this.S * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawBoard(g: Game): void {
    const ctx = this.ctx;
    const S = this.S;
    const hl = new Set<number>();
    if (this.ghost?.valid) {
      for (const r of this.ghost.lines.rows) for (let c = 0; c < N; c++) hl.add(r * N + c);
      for (const c of this.ghost.lines.cols) for (let r = 0; r < N; r++) hl.add(r * N + c);
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const tile = g.board.get(r, c);
        if (!tile) continue;
        const same = (rr: number, cc: number) => g.board.get(rr, cc)?.group === tile.group;
        const j: Joins = { t: same(r - 1, c), r: same(r, c + 1), b: same(r + 1, c), l: same(r, c - 1) };
        const x = this.bx + c * S;
        const y = this.by + r * S;
        const born = this.pops.get(r * N + c);
        const age = born === undefined ? 1 : (this.time - born) / 0.22;
        if (age < 1 && !this.reduced) {
          const sc = 1 + 0.14 * Math.sin(Math.PI * age);
          ctx.save();
          ctx.translate(x + S / 2, y + S / 2);
          ctx.scale(sc, sc);
          drawCell(ctx, -S / 2, -S / 2, S, tile.flavor, j);
          ctx.restore();
        } else {
          drawCell(ctx, x, y, S, tile.flavor, j);
        }
        if (hl.has(r * N + c)) {
          ctx.fillStyle = `rgba(255,255,255,${0.22 + 0.2 * pulse})`;
          ctx.fillRect(x, y, S, S);
        }
      }
    }
    // Empty cells of a line about to snap also light up, so the whole line reads as one.
    for (const i of hl) {
      if (g.board.tiles[i]) continue;
      const x = this.bx + (i % N) * S;
      const y = this.by + Math.floor(i / N) * S;
      ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.12 * pulse})`;
      ctx.beginPath();
      ctx.roundRect(x + S * 0.06, y + S * 0.06, S * 0.88, S * 0.88, S * 0.16);
      ctx.fill();
    }
  }

  private drawGhost(g: Game): void {
    const gh = this.ghost;
    const idx = this.drag ? this.drag.index : this.kbIndex;
    const piece = g.tray[idx];
    if (!gh || !piece) return;
    const ctx = this.ctx;
    const S = this.S;
    if (gh.valid) {
      ctx.save();
      ctx.globalAlpha = this.drag ? 0.42 : 0.7;
      drawPiece(ctx, piece.cells, this.bx + gh.c * S, this.by + gh.r * S, S, piece.flavor);
      ctx.restore();
    } else if (!this.drag) {
      // Keyboard: show where the piece is, in red, when it doesn't fit there.
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#2a0006';
      for (const [r, c] of piece.cells) {
        ctx.beginPath();
        ctx.roundRect(this.bx + (gh.c + c) * S + S * 0.08, this.by + (gh.r + r) * S + S * 0.08, S * 0.84, S * 0.84, S * 0.16);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawTray(g: Game): void {
    const ctx = this.ctx;
    for (const it of this.trayItems()) {
      const p = it.piece;
      if (this.drag?.id === p.id) continue;
      const a = this.anims.get(p.id);
      if (!a) continue;
      const fits = g.board.fits(p);
      let x = a.x;
      let y = a.y;
      let s = a.s;
      if (a.back) {
        const e = easeOut(a.back.t);
        x = a.back.x + (x - a.back.x) * e;
        y = a.back.y + (y - a.back.y) * e;
        s = a.back.s + (s - a.back.s) * e;
      }
      const age = (this.time - a.born) / 0.35;
      const sc = age < 1 && !this.reduced ? easeOutBack(age) : 1;
      ctx.save();
      const w = p.w * s;
      const h = p.h * s;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(sc, sc);
      if (this.kbIndex === it.index) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
        ctx.setLineDash([]);
      }
      ctx.globalAlpha = fits || g.over ? 1 : 0.4;
      drawPiece(ctx, p.cells, -w / 2, -h / 2, s, p.flavor);
      ctx.restore();
    }
  }

  private drawDragged(g: Game): void {
    const d = this.drag;
    if (!d) return;
    const p = g.tray[d.index];
    if (!p) return;
    const ctx = this.ctx;
    const tl = this.dragTopLeft();
    ctx.save();
    ctx.shadowColor = 'rgba(40,0,8,0.5)';
    ctx.shadowBlur = this.S * 0.4;
    ctx.shadowOffsetY = this.S * 0.25;
    drawPiece(ctx, p.cells, tl.x, tl.y, this.S, p.flavor);
    ctx.restore();
  }

  private drawParticles(): void {
    const ctx = this.ctx;
    for (const p of this.parts) {
      if (p.delay > 0) continue;
      const k = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, k * 2.2);
      if (p.kind === 'half') {
        drawHalf(ctx, p.size, p.flavor, p.side);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
    // Cells waiting for their snap still show whole until the wave reaches them.
    for (const p of this.parts) {
      if (p.kind !== 'half' || p.delay <= 0 || p.side !== -1) continue;
      const x = p.x - (p.vertical ? 0 : -this.S * 0.22) - this.S / 2;
      const y = p.y - (p.vertical ? -this.S * 0.22 : 0) - this.S / 2;
      drawCell(ctx, x, y, this.S, p.flavor);
    }
  }

  private drawTexts(): void {
    const ctx = this.ctx;
    const S = this.S;
    const cx = this.bx + this.boardPx / 2;
    const cy = this.by + this.boardPx / 2;
    for (const b of this.texts) {
      // Fade in fast, hold, then fade out over the last 0.3 s, or faster when pushed out.
      let alpha = clamp(b.age / 0.08, 0, 1) * clamp((b.life - b.age) / 0.3, 0, 1);
      if (b.out !== undefined) alpha *= clamp(b.out / BANNER_FADE, 0, 1);
      if (alpha <= 0) continue;
      const rise = this.reduced ? 0 : easeOut(b.age / b.life) * S * 0.35;
      const heights = b.lines.map((ln) => ln.size * S * 1.12);
      let y = cy - heights.reduce((a, h) => a + h, 0) / 2 - rise;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      b.lines.forEach((ln, i) => {
        const size = ln.size * S;
        const h = heights[i];
        // Lines pop in one after another.
        const pop = this.reduced ? 1 : easeOutBack((b.age - i * 0.07) / 0.28);
        if (pop > 0) {
          ctx.save();
          ctx.translate(cx, y + h / 2);
          ctx.scale(pop, pop);
          ctx.font = `700 ${Math.round(size)}px ${FONT}`;
          ctx.lineWidth = size * 0.18;
          ctx.strokeStyle = '#4a0010';
          ctx.strokeText(ln.text, 0, 0);
          ctx.fillStyle = ln.color ?? '#ffffff';
          ctx.fillText(ln.text, 0, 0);
          ctx.restore();
        }
        y += h;
      });
      ctx.restore();
    }
  }
}
