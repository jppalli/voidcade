import { describe, expect, it } from 'vitest';
import { FLAG, HIDDEN, MODES, Minesweeper, OPEN, mulberry32 } from '../src/game/minesweeper';

const make = (modeIndex = 0, seed = 1) => new Minesweeper(MODES[modeIndex], mulberry32(seed));
const countMines = (g: Minesweeper) => g.mine.reduce((a, b) => a + b, 0);

describe('mine placement', () => {
  it('places no mines before the first move', () => {
    expect(countMines(make())).toBe(0);
  });

  it('places exactly the right number of mines, and the first click and its neighbours are safe', () => {
    for (let m = 0; m < MODES.length; m++) {
      for (let seed = 1; seed <= 60; seed++) {
        const g = make(m, seed);
        const first = (seed * 37) % g.size;
        g.open(first);
        expect(countMines(g)).toBe(MODES[m].mines);
        expect(g.mine[first]).toBe(0);
        for (const n of g.neighbors(first)) expect(g.mine[n]).toBe(0);
        expect(g.status).not.toBe('lost');
      }
    }
  });

  it('keeps the first click safe on a board too small to protect its neighbours', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Minesweeper({ cols: 3, rows: 3, mines: 8 }, mulberry32(seed));
      g.open(4);
      expect(countMines(g)).toBe(8);
      expect(g.mine[4]).toBe(0);
    }
  });

  it('is repeatable for the same seed', () => {
    const a = make(1, 7);
    const b = make(1, 7);
    a.open(100);
    b.open(100);
    expect([...a.mine]).toEqual([...b.mine]);
  });

  it('rejects impossible mine counts', () => {
    expect(() => new Minesweeper({ cols: 2, rows: 2, mines: 4 })).toThrow();
    expect(() => new Minesweeper({ cols: 2, rows: 2, mines: 0 })).toThrow();
  });

  it('counts adjacent mines correctly', () => {
    const g = make(2, 5);
    g.open(0);
    for (let i = 0; i < g.size; i++) {
      let n = 0;
      for (const j of g.neighbors(i)) n += g.mine[j];
      expect(g.adj[i]).toBe(n);
    }
  });
});

describe('opening and flood fill', () => {
  it('opens a connected empty region and its numbered border, and nothing else', () => {
    const g = make(2, 3);
    const r = g.open(0)!;
    expect(r.cells.length).toBe(r.depth.length);
    expect(r.cells[0]).toBe(0);
    expect(r.depth[0]).toBe(0);
    for (let k = 1; k < r.depth.length; k++) expect(r.depth[k]).toBeGreaterThanOrEqual(r.depth[k - 1]);
    for (let i = 0; i < g.size; i++) {
      if (g.state[i] === OPEN && g.adj[i] === 0) {
        for (const n of g.neighbors(i)) expect(g.state[n]).toBe(OPEN);
      }
      if (g.state[i] === OPEN) expect(g.mine[i]).toBe(0);
    }
    expect(g.opened).toBe(r.cells.length);
  });

  it('does not flood through flags, and ignores flagged and open cells', () => {
    const g = make(0, 11);
    g.open(40);
    const hidden = [...g.state].findIndex((s) => s === HIDDEN);
    g.toggleFlag(hidden);
    expect(g.open(hidden)).toBeNull();
    const openCell = [...g.state].findIndex((s) => s === OPEN);
    expect(g.open(openCell)).toBeNull();
    for (let i = 0; i < g.size; i++) if (g.state[i] === OPEN && g.adj[i] === 0) for (const n of g.neighbors(i)) expect(g.state[n]).not.toBe(HIDDEN);
  });

  it('loses when a mine is opened', () => {
    const g = make(0, 4);
    g.open(40);
    const mine = [...g.mine].findIndex((m) => m === 1);
    const r = g.open(mine)!;
    expect(r.hitMine).toBe(true);
    expect(g.status).toBe('lost');
    expect(g.exploded).toBe(mine);
    expect(g.open(0)).toBeNull();
    expect(g.toggleFlag(0)).toBeNull();
  });
});

describe('flags', () => {
  it('toggles flags and keeps the mine counter in step, including below zero', () => {
    const g = make();
    expect(g.minesLeft).toBe(10);
    expect(g.toggleFlag(0)).toBe('flag');
    expect(g.minesLeft).toBe(9);
    expect(g.toggleFlag(0)).toBe('unflag');
    expect(g.minesLeft).toBe(10);
    for (let i = 0; i < 12; i++) g.toggleFlag(i);
    expect(g.minesLeft).toBe(-2);
  });

  it('cannot flag an open cell', () => {
    const g = make(0, 2);
    g.open(40);
    const openCell = [...g.state].findIndex((s) => s === OPEN);
    expect(g.toggleFlag(openCell)).toBeNull();
  });

  it('allows flags before the first move', () => {
    const g = make();
    g.toggleFlag(5);
    expect(g.state[5]).toBe(FLAG);
    expect(g.status).toBe('ready');
  });
});

/** Find a board where the first move leaves a number with a hidden safe neighbour. */
function findChordCase() {
  for (let seed = 1; seed < 500; seed++) {
    const g = make(0, seed);
    g.open(40);
    if (g.status !== 'playing') continue;
    for (let i = 0; i < g.size; i++) {
      if (g.state[i] !== OPEN || g.adj[i] === 0) continue;
      const hiddenNeighbours = g.neighbors(i).filter((n) => g.state[n] === HIDDEN);
      const mines = hiddenNeighbours.filter((n) => g.mine[n]);
      const safe = hiddenNeighbours.filter((n) => !g.mine[n]);
      if (mines.length === g.adj[i] && safe.length > 0) return { g, i, mines, safe };
    }
  }
  throw new Error('no chord case found');
}

describe('chording', () => {
  it('opens the remaining neighbours when the flags match the number', () => {
    const { g, i, mines, safe } = findChordCase();
    mines.forEach((m) => g.toggleFlag(m));
    const r = g.chord(i)!;
    expect(r).not.toBeNull();
    expect(r.hitMine).toBe(false);
    for (const s of safe) expect(g.state[s]).toBe(OPEN);
  });

  it('does nothing when the flag count does not match', () => {
    const { g, i, mines } = findChordCase();
    if (mines.length > 1) g.toggleFlag(mines[0]);
    expect(g.chord(i)).toBeNull();
  });

  it('opens a mine, and loses, when a flag is in the wrong place', () => {
    const { g, i, mines, safe } = findChordCase();
    mines.slice(1).forEach((m) => g.toggleFlag(m));
    g.toggleFlag(safe[0]); // wrong flag, one mine left unflagged
    const r = g.chord(i)!;
    expect(r.hitMine).toBe(true);
    expect(g.status).toBe('lost');
    expect(g.exploded).toBe(mines[0]);
  });

  it('does not work on hidden cells or on zeros', () => {
    const g = make(0, 6);
    g.open(40);
    const hidden = [...g.state].findIndex((s) => s === HIDDEN);
    expect(g.chord(hidden)).toBeNull();
    const zero = [...g.state].findIndex((s, k) => s === OPEN && g.adj[k] === 0);
    if (zero >= 0) expect(g.chord(zero)).toBeNull();
  });
});

describe('winning', () => {
  it('wins when every safe cell is open, and flags the mines that are left', () => {
    for (let m = 0; m < MODES.length; m++) {
      const g = make(m, 9);
      g.open(g.size >> 1);
      for (let i = 0; i < g.size && g.status === 'playing'; i++) if (!g.mine[i]) g.open(i);
      expect(g.status).toBe('won');
      expect(g.opened).toBe(g.size - g.mines);
      expect(g.flags).toBe(g.mines);
      expect(g.minesLeft).toBe(0);
      for (let i = 0; i < g.size; i++) expect(g.state[i] === FLAG).toBe(g.mine[i] === 1);
      expect(g.open(0)).toBeNull();
    }
  });
});
