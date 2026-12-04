import { FLAG, OPEN, type Minesweeper } from '../game/minesweeper';
import { drawText, TEXT_HEIGHT } from './font';
import { CELL, computeLayout, inBox, type Layout } from './layout';
import { bevel, lerpColor, makeCanvas, px, rect } from './pixels';
import { buildSprites, C, drawLed, type FaceId, type Sprites } from './sprites';

export type { FaceId };

export interface View {
  game: Minesweeper;
  /** Time in ms, to decide which animated cells are visible yet. */
  now: number;
  /** For each cell, the time from which it is shown as opened. 0 means at once. */
  revealAt: Float64Array;
  /** Hidden cells drawn pushed in, because the pointer is on them. */
  pressed: readonly number[];
  face: FaceId;
  faceDown: boolean;
  /** Value for the left counter (mines left). */
  mines: number;
  /** Value for the right counter (seconds). */
  seconds: number;
  /** Keyboard cursor cell, or -1. */
  cursor: number;
}

/**
 * Draws the whole window onto one canvas at a whole-number scale of device pixels, so every
 * logical pixel is exactly the same size on screen.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprites: Sprites = buildSprites();
  private frame!: HTMLCanvasElement;
  layout!: Layout;
  scale = 1;
  /** Screen (CSS) pixels per logical pixel. */
  cssScale = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  setSize(cols: number, rows: number): void {
    this.layout = computeLayout(cols, rows);
    this.frame = this.buildFrame(this.layout);
  }

  /** Picks the biggest whole-number scale that fits, and sizes the canvas. Returns CSS pixels per logical pixel. */
  fit(availW: number, availH: number, dpr: number): number {
    const L = this.layout;
    const byW = Math.floor((availW * dpr) / L.W);
    const byH = Math.floor((availH * dpr) / L.H + 0.2);
    let s = Math.max(1, Math.min(byW, byH));
    // Cells smaller than about 14 CSS pixels are hard to hit: keep them bigger and let the page scroll.
    if ((s / dpr) * CELL < 14) s = Math.max(1, Math.ceil((0.875 * dpr) - 1e-9));
    this.scale = s;
    this.cssScale = s / dpr;
    this.canvas.width = L.W * s;
    this.canvas.height = L.H * s;
    this.canvas.style.width = `${(L.W * s) / dpr}px`;
    this.canvas.style.height = `${(L.H * s) / dpr}px`;
    return this.cssScale;
  }

  toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) * this.layout.W) / r.width, y: ((clientY - r.top) * this.layout.H) / r.height };
  }

  hitFace(x: number, y: number): boolean {
    return inBox(this.layout.face, x, y);
  }

  /** Cell index under a logical point, or -1. */
  cellAt(x: number, y: number): number {
    const f = this.layout.field;
    if (!inBox(f, x, y)) return -1;
    return Math.floor((y - f.y) / CELL) * this.layout.cols + Math.floor((x - f.x) / CELL);
  }

  /** Centre of a cell in client coordinates (used by tests). */
  cellCenter(i: number): { x: number; y: number } {
    const L = this.layout;
    const r = this.canvas.getBoundingClientRect();
    const lx = L.field.x + (i % L.cols) * CELL + CELL / 2;
    const ly = L.field.y + Math.floor(i / L.cols) * CELL + CELL / 2;
    return { x: r.left + (lx * r.width) / L.W, y: r.top + (ly * r.height) / L.H };
  }

  faceCenter(): { x: number; y: number } {
    const L = this.layout;
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((L.face.x + 13) * r.width) / L.W, y: r.top + ((L.face.y + 13) * r.height) / L.H };
  }

  private buildFrame(L: Layout): HTMLCanvasElement {
    const { canvas, ctx } = makeCanvas(L.W, L.H);
    rect(ctx, 0, 0, L.W, L.H, C.gray);
    bevel(ctx, 0, 0, L.W, L.H, [
      ['#DFDFDF', '#0A0A0A'],
      [C.white, C.dark],
    ]);

    // Title bar: navy to blue, a mine icon and the name.
    const t = L.title;
    for (let x = 0; x < t.w; x++) rect(ctx, t.x + x, t.y, 1, t.h, lerpColor('#000080', '#1084D0', x / (t.w - 1)));
    ctx.drawImage(this.sprites.icon, t.x + 2, t.y + 1);
    drawText(ctx, 'MINESWEEPER', t.x + 22, t.y + Math.floor((t.h - TEXT_HEIGHT) / 2), C.white);

    // Header (counters and face) and the sunken board border.
    const sunken: [string, string][] = [
      [C.dark, C.white],
      [C.dark, C.white],
    ];
    bevel(ctx, L.header.x, L.header.y, L.header.w, L.header.h, sunken);
    for (const c of [L.counterL, L.counterR]) {
      bevel(ctx, c.x, c.y, c.w, c.h, [[C.dark, C.white]]);
      rect(ctx, c.x + 1, c.y + 1, c.w - 2, c.h - 2, C.black);
    }
    bevel(ctx, L.board.x, L.board.y, L.board.w, L.board.h, [...sunken, [C.dark, C.white]]);
    rect(ctx, L.field.x, L.field.y, L.field.w, L.field.h, C.gray);
    return canvas;
  }

  private drawCounter(box: { x: number; y: number }, value: number): void {
    const v = Math.max(-99, Math.min(999, Math.trunc(value)));
    const text = v < 0 ? `-${String(-v).padStart(2, '0')}` : String(v).padStart(3, '0');
    for (let i = 0; i < 3; i++) drawLed(this.ctx, box.x + 1 + i * 13, box.y + 1, text[i]);
  }

  /** Draws one frame. Returns true while cells are still waiting to be revealed, so the caller keeps animating. */
  draw(v: View): boolean {
    const { ctx, layout: L, sprites: S, scale: s } = this;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.frame, 0, 0);

    this.drawCounter(L.counterL, v.mines);
    this.drawCounter(L.counterR, v.seconds);
    const face = S.faces[v.face];
    ctx.drawImage(v.faceDown ? face.down : face.up, L.face.x, L.face.y);

    const g = v.game;
    const lost = g.status === 'lost';
    let waiting = false;
    for (let i = 0; i < g.size; i++) {
      const x = L.field.x + (i % L.cols) * CELL;
      const y = L.field.y + Math.floor(i / L.cols) * CELL;
      const state = g.state[i];
      const shown = v.revealAt[i] <= v.now;
      if (!shown) waiting = true;

      let sprite: HTMLCanvasElement;
      if (lost && i === g.exploded) sprite = S.exploded;
      else if (lost && g.mine[i] && state !== FLAG) sprite = state === OPEN || shown ? S.mine : S.hidden;
      else if (lost && state === FLAG && !g.mine[i]) sprite = shown ? S.wrong : S.flag;
      else if (state === FLAG) sprite = S.flag;
      else if (state === OPEN) sprite = shown ? S.numbers[g.adj[i]] : S.hidden;
      else sprite = v.pressed.includes(i) ? S.flat : S.hidden;
      ctx.drawImage(sprite, x, y);

      if (i === v.cursor) {
        for (let k = 0; k < 12; k += 2) {
          px(ctx, x + 2 + k, y + 2, C.black);
          px(ctx, x + 2 + k, y + 13, C.black);
          px(ctx, x + 2, y + 2 + k, C.black);
          px(ctx, x + 13, y + 2 + k, C.black);
        }
      }
    }
    return waiting;
  }
}
