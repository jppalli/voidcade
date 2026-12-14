import { describe, expect, it } from 'vitest';
import { Board, lineCount, N } from '../src/game/board';
import { Game, linePoints, MAX_BREAKS, PERFECT_BONUS, START_BREAKS } from '../src/game/game';
import { isConnected, normalize, splitCells, TEMPLATES, type Piece } from '../src/game/pieces';
import { defaultProgress, parseProgress } from '../src/game/progress';
import { setupBreak, setupDrag, TUT_ROW } from '../src/game/tutorial';

const bar = (w: number, id = 99): Piece => ({ ...normalize(Array.from({ length: w }, (_, c) => [0, c] as const)), id, flavor: 'milk' });

describe('pieces', () => {
  it('every template is connected, normalised and fits the board', () => {
    for (const tp of TEMPLATES) {
      expect(isConnected(tp.cells)).toBe(true);
      expect(Math.min(...tp.cells.map((c) => c[0]))).toBe(0);
      expect(Math.min(...tp.cells.map((c) => c[1]))).toBe(0);
      expect(tp.w).toBeLessThanOrEqual(N);
      expect(tp.h).toBeLessThanOrEqual(N);
    }
  });

  it('snaps every multi-cell template into two connected halves that cover it exactly', () => {
    for (const tp of TEMPLATES.filter((x) => x.cells.length > 1)) {
      const split = splitCells(tp.cells);
      expect(split).not.toBeNull();
      const [a, b] = split!;
      expect(isConnected(a) && isConnected(b)).toBe(true);
      expect(a.length + b.length).toBe(tp.cells.length);
      const keys = new Set([...a, ...b].map((c) => c.join(',')));
      expect(keys.size).toBe(tp.cells.length);
    }
  });

  it('breaks a four-finger bar into two even halves, like the real thing', () => {
    const [a, b] = splitCells(bar(4).cells)!;
    expect(a.length).toBe(2);
    expect(b.length).toBe(2);
    expect(splitCells(bar(1).cells)).toBeNull();
  });
});

describe('board', () => {
  it('clears a full row and a full column together, counting the shared cell once', () => {
    const b = new Board();
    for (let c = 0; c < N; c++) b.place(bar(1), 2, c, { group: 1, flavor: 'milk' });
    for (let r = 0; r < N; r++) if (r !== 2) b.place(bar(1), r, 5, { group: 2, flavor: 'dark' });
    const lines = b.fullLines();
    expect(lines).toEqual({ rows: [2], cols: [5] });
    expect(b.clear(lines)).toHaveLength(15);
    expect(b.empty).toBe(true);
  });

  it('previews lines before placing and rejects overlaps and edges', () => {
    const b = new Board();
    for (let c = 0; c < N - 2; c++) b.place(bar(1), 0, c, { group: 1, flavor: 'milk' });
    expect(b.linesIf(bar(2), 0, N - 2)).toEqual({ rows: [0], cols: [] });
    expect(b.canPlace(bar(2), 0, 0)).toBe(false);
    expect(b.canPlace(bar(2), 1, N - 1)).toBe(false);
  });
});

describe('game', () => {
  it('scores more for bigger clears and longer combos', () => {
    expect(linePoints(1, 1)).toBe(80);
    expect(linePoints(2, 1)).toBe(320);
    expect(linePoints(1, 3)).toBe(160);
    expect(linePoints(0, 5)).toBe(0);
  });

  it('awards points, a break and the perfect bonus when a move empties the board', () => {
    const g = new Game('endless', 1);
    for (let c = 0; c < N - 4; c++) g.board.place(bar(1), 0, c, { group: 1, flavor: 'milk' });
    g.tray = [bar(4, 1), bar(1, 2), bar(1, 3)];
    g.breaks = 0;
    const res = g.place(0, 0, N - 4)!;
    expect(res.lines.rows).toEqual([0]);
    expect(res.perfect).toBe(true);
    expect(res.points).toBe(4 + 80 + PERFECT_BONUS);
    expect(g.tray).toHaveLength(2);
  });

  it('spends a break to split a tray piece and refuses when none are left', () => {
    const g = new Game('endless', 2);
    g.tray = [bar(4, 1), bar(2, 2), bar(1, 3)];
    expect(g.breaks).toBe(START_BREAKS);
    const res = g.breakPiece(0)!;
    expect(res.halves.map((h) => h.cells.length)).toEqual([2, 2]);
    expect(g.tray).toHaveLength(4);
    expect(g.breaks).toBe(START_BREAKS - 1);
    expect(g.breakBlocker(3)).toBe('too-small');
    g.breaks = 0;
    expect(g.breakBlocker(0)).toBe('none-left');
    expect(MAX_BREAKS).toBeGreaterThan(START_BREAKS);
  });

  it('ends when nothing fits, even after a break', () => {
    const g = new Game('endless', 3);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r + c) % 2 === 0) g.board.place(bar(1), r, c, { group: r * N + c, flavor: 'milk' });
    g.tray = [bar(2, 1)];
    g.breaks = 0;
    expect(g.canMove()).toBe(false);
    g.breaks = 1;
    expect(g.canMove()).toBe(true);
  });

  it('runs out of time in timed mode', () => {
    const g = new Game('timed', 4);
    g.tick(119);
    expect(g.over).toBe(false);
    g.tick(2);
    expect(g.over).toBe(true);
    expect(g.reason).toBe('time');
  });
});

describe('progress', () => {
  it('survives corrupt data and keeps valid fields', () => {
    expect(parseProgress('{bad')).toEqual(defaultProgress());
    const p = parseProgress(JSON.stringify({ best: { timed: 1200, endless: -5 }, lang: 'es', seenTips: true }));
    expect(p.best).toEqual({ timed: 1200, endless: 0 });
    expect(p.lang).toBe('es');
    expect(p.seenTips).toBe(true);
  });
});

describe('tutorial', () => {
  it('step 1: the dealt bar snaps the row at the target', () => {
    const g = new Game('endless', 1);
    const tgt = setupDrag(g);
    expect(g.tray).toHaveLength(1);
    const res = g.place(0, tgt.r, tgt.c)!;
    expect(res.lines.rows).toEqual([TUT_ROW]);
    expect(g.board.empty).toBe(true);
  });
  it('step 2: the bar only fits the gap after a break', () => {
    const g = new Game('endless', 1);
    const tgt = setupBreak(g);
    expect(g.board.canPlace(g.tray[0], tgt.r, tgt.c)).toBe(false);
    expect(g.breakPiece(0)).not.toBeNull();
    expect(g.tray).toHaveLength(2);
    expect(lineCount(g.place(0, tgt.r, tgt.c)!.lines)).toBe(1);
  });
  it('remembers that the tutorial is done', () => {
    expect(defaultProgress().tutorialDone).toBe(false);
    expect(parseProgress('{"tutorialDone":true}').tutorialDone).toBe(true);
  });
});
