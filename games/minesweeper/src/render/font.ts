import { px, type Ctx } from './pixels';

/** A 5x7 pixel font with only the letters the title bar needs. Drawn bold (each pixel is two wide). */
const GLYPHS: Record<string, readonly string[]> = {
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
};

export const TEXT_HEIGHT = 7;

export function drawText(ctx: Ctx, text: string, x: number, y: number, color: string): void {
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) {
      cx += 4;
      continue;
    }
    g.forEach((row, gy) => {
      for (let gx = 0; gx < row.length; gx++) {
        if (row[gx] === '#') {
          px(ctx, cx + gx, y + gy, color);
          px(ctx, cx + gx + 1, y + gy, color);
        }
      }
    });
    cx += g[0].length + 2;
  }
}
