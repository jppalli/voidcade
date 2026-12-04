/** Pure Minesweeper rules. No DOM access, so everything here is unit tested. */

export interface Mode {
  id: string;
  label: string;
  cols: number;
  rows: number;
  mines: number;
}

/** The three classic boards. */
export const MODES: Mode[] = [
  { id: 'beginner', label: 'Beginner', cols: 9, rows: 9, mines: 10 },
  { id: 'intermediate', label: 'Intermediate', cols: 16, rows: 16, mines: 40 },
  { id: 'expert', label: 'Expert', cols: 30, rows: 16, mines: 99 },
];

export const HIDDEN = 0;
export const OPEN = 1;
export const FLAG = 2;

export type Status = 'ready' | 'playing' | 'won' | 'lost';

/** Cells opened by one move, in the order the flood fill reached them. */
export interface Opened {
  cells: number[];
  /** Flood-fill distance of each cell from where the move started (parallel to `cells`). */
  depth: number[];
  hitMine: boolean;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Minesweeper {
  readonly cols: number;
  readonly rows: number;
  readonly mines: number;
  readonly size: number;
  /** 1 where a mine is. Empty until the first move. */
  readonly mine: Uint8Array;
  /** Number of mines around each cell. */
  readonly adj: Uint8Array;
  /** HIDDEN, OPEN or FLAG for each cell. */
  readonly state: Uint8Array;
  status: Status = 'ready';
  /** The mine the player opened, or -1. */
  exploded = -1;
  flags = 0;
  /** Safe cells opened so far. */
  opened = 0;

  private placed = false;
  private readonly nbrs: number[][];

  constructor(
    mode: Pick<Mode, 'cols' | 'rows' | 'mines'>,
    private readonly rng: () => number = Math.random,
  ) {
    this.cols = mode.cols;
    this.rows = mode.rows;
    this.mines = mode.mines;
    this.size = mode.cols * mode.rows;
    if (mode.mines < 1 || mode.mines >= this.size) throw new Error('mine count must be between 1 and cells - 1');
    this.mine = new Uint8Array(this.size);
    this.adj = new Uint8Array(this.size);
    this.state = new Uint8Array(this.size);
    this.nbrs = Array.from({ length: this.size }, (_, i) => this.computeNeighbors(i));
  }

  private computeNeighbors(i: number): number[] {
    const x = i % this.cols;
    const y = (i / this.cols) | 0;
    const out: number[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < this.cols && ny < this.rows) out.push(ny * this.cols + nx);
      }
    }
    return out;
  }

  neighbors(i: number): readonly number[] {
    return this.nbrs[i];
  }

  get minesLeft(): number {
    return this.mines - this.flags;
  }

  /** True until the game is won or lost. */
  get active(): boolean {
    return this.status === 'ready' || this.status === 'playing';
  }

  /** Mines go down on the first move, never on the cell opened or the cells around it. */
  private place(safe: number): void {
    const banned = new Set<number>([safe, ...this.nbrs[safe]]);
    let pool: number[] = [];
    for (let i = 0; i < this.size; i++) if (!banned.has(i)) pool.push(i);
    if (pool.length < this.mines) {
      // A tiny board: keep only the opened cell safe.
      pool = [];
      for (let i = 0; i < this.size; i++) if (i !== safe) pool.push(i);
    }
    for (let k = 0; k < this.mines; k++) {
      const j = k + Math.floor(this.rng() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
      this.mine[pool[k]] = 1;
    }
    for (let i = 0; i < this.size; i++) {
      let n = 0;
      for (const j of this.nbrs[i]) n += this.mine[j];
      this.adj[i] = n;
    }
    this.placed = true;
  }

  toggleFlag(i: number): 'flag' | 'unflag' | null {
    if (!this.active) return null;
    if (this.state[i] === HIDDEN) {
      this.state[i] = FLAG;
      this.flags++;
      return 'flag';
    }
    if (this.state[i] === FLAG) {
      this.state[i] = HIDDEN;
      this.flags--;
      return 'unflag';
    }
    return null;
  }

  /** Open a hidden cell. Returns null when the move is not allowed. */
  open(i: number): Opened | null {
    if (!this.active || this.state[i] !== HIDDEN) return null;
    return this.openFrom([i]);
  }

  /**
   * Open every hidden neighbour of a number whose flags add up to it.
   * A wrong flag means a real mine gets opened, as in the original game.
   */
  chord(i: number): Opened | null {
    if (!this.active || this.state[i] !== OPEN || this.adj[i] === 0) return null;
    let flagged = 0;
    const targets: number[] = [];
    for (const n of this.nbrs[i]) {
      if (this.state[n] === FLAG) flagged++;
      else if (this.state[n] === HIDDEN) targets.push(n);
    }
    if (flagged !== this.adj[i] || targets.length === 0) return null;
    return this.openFrom(targets);
  }

  private openFrom(starts: number[]): Opened {
    if (!this.placed) this.place(starts[0]);
    this.status = 'playing';
    const cells: number[] = [];
    const depth: number[] = [];
    const queue: number[] = [];
    const queueDepth: number[] = [];
    let hit = false;

    for (const s of starts) {
      if (this.state[s] !== HIDDEN) continue;
      this.state[s] = OPEN;
      cells.push(s);
      depth.push(0);
      if (this.mine[s]) {
        hit = true;
        if (this.exploded < 0) this.exploded = s;
      } else {
        this.opened++;
        if (this.adj[s] === 0) {
          queue.push(s);
          queueDepth.push(0);
        }
      }
    }

    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const d = queueDepth[head];
      for (const n of this.nbrs[i]) {
        if (this.state[n] !== HIDDEN) continue;
        this.state[n] = OPEN;
        this.opened++;
        cells.push(n);
        depth.push(d + 1);
        if (this.adj[n] === 0) {
          queue.push(n);
          queueDepth.push(d + 1);
        }
      }
    }

    if (hit) {
      this.status = 'lost';
    } else if (this.opened === this.size - this.mines) {
      this.status = 'won';
      for (let i = 0; i < this.size; i++) {
        if (this.mine[i] && this.state[i] === HIDDEN) {
          this.state[i] = FLAG;
          this.flags++;
        }
      }
    }
    return { cells, depth, hitMine: hit };
  }
}
