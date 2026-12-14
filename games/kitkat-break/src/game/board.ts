import type { Flavor, Shape } from './pieces';

export const N = 8;

/** One occupied square. `group` ties together the cells placed in one move, so they draw as one bar. */
export interface Tile {
  group: number;
  flavor: Flavor;
}

export interface Lines {
  rows: number[];
  cols: number[];
}

export interface ClearedTile {
  r: number;
  c: number;
  tile: Tile;
  /** True when the cell was in a full row (it snaps left and right), false for a column. */
  inRow: boolean;
}

export const lineCount = (l: Lines): number => l.rows.length + l.cols.length;

export class Board {
  readonly tiles: (Tile | null)[] = new Array(N * N).fill(null);

  get(r: number, c: number): Tile | null {
    if (r < 0 || c < 0 || r >= N || c >= N) return null;
    return this.tiles[r * N + c];
  }

  canPlace(s: Shape, r: number, c: number): boolean {
    for (const [dr, dc] of s.cells) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= N || cc >= N || this.tiles[rr * N + cc]) return false;
    }
    return true;
  }

  fits(s: Shape): boolean {
    for (let r = 0; r <= N - s.h; r++) for (let c = 0; c <= N - s.w; c++) if (this.canPlace(s, r, c)) return true;
    return false;
  }

  place(s: Shape, r: number, c: number, tile: Tile): void {
    for (const [dr, dc] of s.cells) this.tiles[(r + dr) * N + (c + dc)] = tile;
  }

  /** Rows and columns that would be full if the shape were placed at r, c. */
  linesIf(s: Shape, r: number, c: number): Lines {
    const added = new Set(s.cells.map(([dr, dc]) => (r + dr) * N + (c + dc)));
    const full = (i: number) => !!this.tiles[i] || added.has(i);
    const rows: number[] = [];
    const cols: number[] = [];
    for (let rr = r; rr < r + s.h; rr++) {
      let ok = true;
      for (let cc = 0; cc < N && ok; cc++) ok = full(rr * N + cc);
      if (ok) rows.push(rr);
    }
    for (let cc = c; cc < c + s.w; cc++) {
      let ok = true;
      for (let rr = 0; rr < N && ok; rr++) ok = full(rr * N + cc);
      if (ok) cols.push(cc);
    }
    return { rows, cols };
  }

  fullLines(): Lines {
    const rows: number[] = [];
    const cols: number[] = [];
    for (let i = 0; i < N; i++) {
      let row = true;
      let col = true;
      for (let j = 0; j < N; j++) {
        row &&= !!this.tiles[i * N + j];
        col &&= !!this.tiles[j * N + i];
      }
      if (row) rows.push(i);
      if (col) cols.push(i);
    }
    return { rows, cols };
  }

  clear(lines: Lines): ClearedTile[] {
    const out = new Map<number, ClearedTile>();
    for (const r of lines.rows) {
      for (let c = 0; c < N; c++) {
        const tile = this.tiles[r * N + c];
        if (tile) out.set(r * N + c, { r, c, tile, inRow: true });
      }
    }
    for (const c of lines.cols) {
      for (let r = 0; r < N; r++) {
        const tile = this.tiles[r * N + c];
        if (tile && !out.has(r * N + c)) out.set(r * N + c, { r, c, tile, inRow: false });
      }
    }
    for (const i of out.keys()) this.tiles[i] = null;
    return [...out.values()];
  }

  get empty(): boolean {
    return this.tiles.every((t) => !t);
  }
}
