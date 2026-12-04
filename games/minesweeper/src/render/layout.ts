/** Where everything sits inside the window, in logical pixels. */

export const CELL = 16;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  W: number;
  H: number;
  cols: number;
  rows: number;
  title: Box;
  header: Box;
  board: Box;
  field: Box;
  counterL: Box;
  counterR: Box;
  face: Box;
}

export function computeLayout(cols: number, rows: number): Layout {
  const boardW = cols * CELL + 6;
  const boardH = rows * CELL + 6;
  const W = boardW + 18;
  const title: Box = { x: 4, y: 4, w: W - 8, h: 18 };
  const header: Box = { x: 9, y: 28, w: boardW, h: 37 };
  const board: Box = { x: 9, y: header.y + header.h + 6, w: boardW, h: boardH };
  const H = board.y + boardH + 9;
  return {
    W,
    H,
    cols,
    rows,
    title,
    header,
    board,
    field: { x: board.x + 3, y: board.y + 3, w: cols * CELL, h: rows * CELL },
    counterL: { x: header.x + 6, y: header.y + 6, w: 41, h: 25 },
    counterR: { x: header.x + header.w - 6 - 41, y: header.y + 6, w: 41, h: 25 },
    face: { x: header.x + ((header.w - 26) >> 1), y: header.y + 5, w: 26, h: 26 },
  };
}

export const inBox = (b: Box, x: number, y: number): boolean => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
