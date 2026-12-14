import { Board, lineCount, type ClearedTile, type Lines } from './board';
import { FLAVORS, normalize, pickTemplate, rng, splitCells, type Cell, type Flavor, type Piece, type Shape } from './pieces';

export type Mode = 'timed' | 'endless';
export type EndReason = 'time' | 'stuck';

export const TIMED_SECONDS = 120;
export const START_BREAKS = 3;
export const MAX_BREAKS = 5;
export const PERFECT_BONUS = 500;
/** The tray never grows past this, so breaking can't flood it. */
export const MAX_TRAY = 5;
/** Placements in a row without a clear before the combo resets. */
export const COMBO_GRACE = 3;

/** Points for clearing `lines` lines at once, on the `streak`-th clearing move in a row. */
export function linePoints(lines: number, streak: number): number {
  if (lines <= 0) return 0;
  return Math.round(80 * lines * lines * (1 + 0.5 * Math.max(0, streak - 1)));
}

export interface PlaceResult {
  piece: Piece;
  r: number;
  c: number;
  lines: Lines;
  cleared: ClearedTile[];
  points: number;
  streak: number;
  perfect: boolean;
  gainedBreak: boolean;
}

export interface BreakResult {
  index: number;
  original: Piece;
  halves: [Piece, Piece];
  /** Offsets of each half inside the original piece, for the snap animation. */
  parts: [Cell[], Cell[]];
}

export class Game {
  readonly board = new Board();
  tray: Piece[] = [];
  score = 0;
  streak = 0;
  bestStreak = 0;
  sinceClear = 0;
  breaks = START_BREAKS;
  breaksUsed = 0;
  linesTotal = 0;
  timeLeft: number;
  over = false;
  reason: EndReason | null = null;
  private nextId = 1;
  private nextGroup = 1;
  private readonly rand: () => number;

  constructor(
    readonly mode: Mode,
    seed = Date.now(),
  ) {
    this.rand = rng(seed);
    this.timeLeft = mode === 'timed' ? TIMED_SECONDS : Infinity;
    this.refill();
  }

  private makePiece(shape: Shape, flavor = FLAVORS[Math.floor(this.rand() * FLAVORS.length)]): Piece {
    const s = normalize(shape.cells);
    return { ...s, id: this.nextId++, flavor };
  }

  /** Replaces the tray with fixed shapes. Used by the first-time tutorial. */
  deal(shapes: readonly (readonly Cell[])[], flavor: Flavor): void {
    this.tray = shapes.map((cells) => this.makePiece(normalize(cells), flavor));
  }

  /** Deals three new pieces, retrying so at least one of them fits when that is possible. */
  refill(): void {
    let set: Piece[] = [];
    for (let attempt = 0; attempt < 40; attempt++) {
      set = [0, 1, 2].map(() => this.makePiece(pickTemplate(this.rand)));
      if (set.some((p) => this.board.fits(p))) break;
    }
    this.tray = set;
  }

  place(index: number, r: number, c: number): PlaceResult | null {
    if (this.over) return null;
    const piece = this.tray[index];
    if (!piece || !this.board.canPlace(piece, r, c)) return null;
    this.board.place(piece, r, c, { group: this.nextGroup++, flavor: piece.flavor });
    this.tray.splice(index, 1);

    let points = piece.cells.length;
    const lines = this.board.fullLines();
    const n = lineCount(lines);
    let cleared: ClearedTile[] = [];
    let gainedBreak = false;
    if (n > 0) {
      this.streak += 1;
      this.sinceClear = 0;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.linesTotal += n;
      points += linePoints(n, this.streak);
      cleared = this.board.clear(lines);
      if ((n >= 2 || this.streak % 3 === 0) && this.breaks < MAX_BREAKS) {
        this.breaks += 1;
        gainedBreak = true;
      }
    } else {
      this.sinceClear += 1;
      if (this.sinceClear >= COMBO_GRACE) this.streak = 0;
    }
    const perfect = n > 0 && this.board.empty;
    if (perfect) points += PERFECT_BONUS;
    this.score += points;

    if (this.tray.length === 0) this.refill();
    this.checkStuck();
    return { piece, r, c, lines, cleared, points, streak: this.streak, perfect, gainedBreak };
  }

  /** Why a piece can't be broken right now, or null when it can. */
  breakBlocker(index: number): 'none-left' | 'too-small' | 'tray-full' | null {
    const p = this.tray[index];
    if (!p) return 'too-small';
    if (this.breaks <= 0) return 'none-left';
    if (p.cells.length < 2) return 'too-small';
    if (this.tray.length >= MAX_TRAY) return 'tray-full';
    return null;
  }

  breakPiece(index: number): BreakResult | null {
    if (this.over || this.breakBlocker(index)) return null;
    const original = this.tray[index];
    const parts = splitCells(original.cells);
    if (!parts) return null;
    const halves: [Piece, Piece] = [
      this.makePiece({ ...normalize(parts[0]) }, original.flavor),
      this.makePiece({ ...normalize(parts[1]) }, original.flavor),
    ];
    this.tray.splice(index, 1, ...halves);
    this.breaks -= 1;
    this.breaksUsed += 1;
    this.checkStuck();
    return { index, original, halves, parts };
  }

  /** True while some piece fits, or could fit after one break. */
  canMove(): boolean {
    if (this.tray.some((p) => this.board.fits(p))) return true;
    if (this.breaks <= 0 || this.tray.length >= MAX_TRAY) return false;
    return this.tray.some((p) => {
      const halves = splitCells(p.cells);
      return !!halves && halves.some((h) => this.board.fits(normalize(h)));
    });
  }

  private checkStuck(): void {
    if (!this.over && !this.canMove()) {
      this.over = true;
      this.reason = 'stuck';
    }
  }

  tick(dt: number): void {
    if (this.over || this.mode !== 'timed') return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.over = true;
      this.reason = 'time';
    }
  }
}
