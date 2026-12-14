import { N } from './board';
import type { Game } from './game';
import type { Cell } from './pieces';

/** The row the tutorial fills. Rows above it stay empty for the caption. */
export const TUT_ROW = 5;

const DOMINO: readonly Cell[] = [
  [0, 0],
  [0, 1],
];

/** Fills `row` with milk bars, leaving the `gaps` columns empty. */
export function fillRowExcept(game: Game, row: number, gaps: readonly number[]): void {
  let group = 900;
  for (let c = 0; c < N; ) {
    if (gaps.includes(c)) {
      c++;
      continue;
    }
    const two = c + 1 < N && !gaps.includes(c + 1);
    const cells: Cell[] = two ? [[0, 0], [0, 1]] : [[0, 0]];
    game.board.place({ cells, w: two ? 2 : 1, h: 1 }, row, c, { group: group++, flavor: 'milk' });
    c += two ? 2 : 1;
  }
}

/** Step 1: drop a two-square bar into a two-square gap to snap the row. */
export function setupDrag(game: Game): { r: number; c: number } {
  fillRowExcept(game, TUT_ROW, [3, 4]);
  game.deal([DOMINO], 'caramel');
  return { r: TUT_ROW, c: 3 };
}

/** Step 2: the gap is one square, so the bar has to be broken first. */
export function setupBreak(game: Game): { r: number; c: number } {
  fillRowExcept(game, TUT_ROW, [6]);
  game.deal([DOMINO], 'white');
  return { r: TUT_ROW, c: 6 };
}
