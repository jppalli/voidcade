import { bevel, drawMap, makeCanvas, px, rect, type Ctx, type Ring } from './pixels';

export const C = {
  gray: '#C0C0C0',
  dark: '#808080',
  white: '#FFFFFF',
  black: '#000000',
  red: '#FF0000',
  yellow: '#FFFF00',
  ledOn: '#FF0000',
  ledOff: '#1C0000',
} as const;

export const NUMBER_COLORS = ['', '#0000FF', '#008000', '#FF0000', '#000080', '#800000', '#008080', '#000000', '#808080'] as const;

/** Bold 7x9 digits, as in the original game. */
const DIGITS: Record<number, readonly string[]> = {
  1: ['...##..', '..###..', '.####..', '...##..', '...##..', '...##..', '...##..', '...##..', '.#####.'],
  2: ['.#####.', '##...##', '##...##', '.....##', '...###.', '..##...', '.##....', '##.....', '#######'],
  3: ['.#####.', '##...##', '.....##', '...###.', '...###.', '.....##', '.....##', '##...##', '.#####.'],
  4: ['....##.', '...###.', '..####.', '.##.##.', '##..##.', '#######', '#######', '....##.', '....##.'],
  5: ['#######', '##.....', '##.....', '######.', '##...##', '.....##', '.....##', '##...##', '.#####.'],
  6: ['..####.', '.##....', '##.....', '######.', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  7: ['#######', '.....##', '.....##', '....##.', '...##..', '...##..', '..##...', '..##...', '..##...'],
  8: ['.#####.', '##...##', '##...##', '.#####.', '##...##', '##...##', '##...##', '##...##', '.#####.'],
};

const FLAG_MAP = [
  '.....RK...',
  '....RRK...',
  '...RRRK...',
  '....RRK...',
  '.....RK...',
  '......K...',
  '......K...',
  '....KKKKK.',
  '..KKKKKKKK',
];

const RAISED: Ring[] = [
  [C.white, C.dark],
  [C.white, C.dark],
];

export type FaceId = 'smile' | 'ooh' | 'dead' | 'cool';

export interface Sprites {
  hidden: HTMLCanvasElement;
  flat: HTMLCanvasElement;
  flag: HTMLCanvasElement;
  mine: HTMLCanvasElement;
  exploded: HTMLCanvasElement;
  wrong: HTMLCanvasElement;
  /** Index 0 is an empty open cell, 1 to 8 are the numbers. */
  numbers: HTMLCanvasElement[];
  faces: Record<FaceId, { up: HTMLCanvasElement; down: HTMLCanvasElement }>;
  icon: HTMLCanvasElement;
}

function drawFlat(ctx: Ctx): void {
  rect(ctx, 0, 0, 16, 16, C.gray);
  rect(ctx, 0, 0, 16, 1, C.dark);
  rect(ctx, 0, 0, 1, 16, C.dark);
}

function drawHidden(ctx: Ctx): void {
  rect(ctx, 0, 0, 16, 16, C.gray);
  bevel(ctx, 0, 0, 16, 16, RAISED);
}

/** A black spiky mine with a white glint, 13x13, centred on (ox+6, oy+6). */
function drawMine(ctx: Ctx, ox: number, oy: number): void {
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      const body = dx * dx + dy * dy <= 17;
      const spike = dx === 0 || dy === 0 || (ax === ay && ax >= 3 && ax <= 4);
      if (body || spike) px(ctx, ox + 6 + dx, oy + 6 + dy, C.black);
    }
  }
  for (const [dx, dy] of [[-2, -2], [-1, -2], [-2, -1], [-1, -1]]) px(ctx, ox + 6 + dx, oy + 6 + dy, C.white);
}

function drawFace(ctx: Ctx, kind: FaceId, ox: number, oy: number): void {
  for (let y = 0; y < 26; y++) {
    for (let x = 0; x < 26; x++) {
      const d2 = (x + 0.5 - 13) ** 2 + (y + 0.5 - 13) ** 2;
      if (d2 <= 90.25) px(ctx, ox + x, oy + y, d2 <= 72.25 ? C.yellow : C.black);
    }
  }
  const dots = (pts: [number, number][], color: string = C.black) => pts.forEach(([x, y]) => px(ctx, ox + x, oy + y, color));
  const eyes: [number, number][] = [[9, 10], [10, 10], [9, 11], [10, 11], [15, 10], [16, 10], [15, 11], [16, 11]];
  const smile: [number, number][] = [[9, 15], [10, 16], [11, 17], [12, 17], [13, 17], [14, 17], [15, 16], [16, 15]];
  switch (kind) {
    case 'smile':
      dots(eyes);
      dots(smile);
      break;
    case 'ooh':
      dots(eyes);
      dots([[12, 15], [13, 15], [11, 16], [14, 16], [11, 17], [14, 17], [12, 18], [13, 18]]);
      break;
    case 'dead':
      dots([[8, 9], [10, 9], [9, 10], [8, 11], [10, 11], [15, 9], [17, 9], [16, 10], [15, 11], [17, 11]]);
      dots([[9, 17], [10, 16], [11, 15], [12, 15], [13, 15], [14, 15], [15, 16], [16, 17]]);
      break;
    case 'cool':
      for (let x = 6; x <= 19; x++) px(ctx, ox + x, oy + 9, C.black);
      for (const y of [10, 11]) for (const x of [7, 8, 9, 10, 11, 14, 15, 16, 17, 18]) px(ctx, ox + x, oy + y, C.black);
      for (const x of [8, 9, 10, 15, 16, 17]) px(ctx, ox + x, oy + 12, C.black);
      dots([[8, 10], [15, 10]], C.white);
      dots(smile);
      break;
  }
}

function faceButton(kind: FaceId, down: boolean): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(26, 26);
  rect(ctx, 0, 0, 26, 26, C.gray);
  bevel(ctx, 0, 0, 26, 26, [[C.dark, C.dark]]);
  if (down) bevel(ctx, 1, 1, 24, 24, [[C.dark, C.dark]]);
  else bevel(ctx, 1, 1, 24, 24, RAISED);
  // The face is 19 pixels wide and sits in the middle of the 26 pixel button. Pressed, it moves one pixel.
  const o = down ? 1 : 0;
  drawFace(ctx, kind, o, o);
  return canvas;
}

export function buildSprites(): Sprites {
  const sprite = (draw: (ctx: Ctx) => void): HTMLCanvasElement => {
    const { canvas, ctx } = makeCanvas(16, 16);
    draw(ctx);
    return canvas;
  };

  const numbers = [sprite(drawFlat)];
  for (let n = 1; n <= 8; n++) {
    numbers.push(
      sprite((ctx) => {
        drawFlat(ctx);
        drawMap(ctx, DIGITS[n], { '#': NUMBER_COLORS[n] }, 5, 4);
      }),
    );
  }

  const faces = {} as Sprites['faces'];
  for (const kind of ['smile', 'ooh', 'dead', 'cool'] as FaceId[]) faces[kind] = { up: faceButton(kind, false), down: faceButton(kind, true) };

  return {
    hidden: sprite(drawHidden),
    flat: numbers[0],
    flag: sprite((ctx) => {
      drawHidden(ctx);
      drawMap(ctx, FLAG_MAP, { R: C.red, K: C.black }, 3, 3);
    }),
    mine: sprite((ctx) => {
      drawFlat(ctx);
      drawMine(ctx, 2, 2);
    }),
    exploded: sprite((ctx) => {
      rect(ctx, 0, 0, 16, 16, C.red);
      rect(ctx, 0, 0, 16, 1, C.dark);
      rect(ctx, 0, 0, 1, 16, C.dark);
      drawMine(ctx, 2, 2);
    }),
    wrong: sprite((ctx) => {
      drawFlat(ctx);
      drawMine(ctx, 2, 2);
      for (let k = 0; k < 12; k++) {
        for (const [x, y] of [[2 + k, 2 + k], [3 + k, 2 + k], [13 - k, 2 + k], [12 - k, 2 + k]]) px(ctx, x, y, C.red);
      }
    }),
    numbers,
    faces,
    icon: sprite((ctx) => {
      rect(ctx, 0, 0, 16, 16, C.gray);
      drawMine(ctx, 2, 2);
    }),
  };
}

/** Seven-segment digits for the counters, 13x23 each. */
const SEGMENTS: Record<string, [number, number, number, number]> = {
  a: [3, 1, 7, 2],
  b: [10, 3, 2, 9],
  c: [10, 11, 2, 9],
  d: [3, 20, 7, 2],
  e: [1, 11, 2, 9],
  f: [1, 3, 2, 9],
  g: [3, 10, 7, 3],
};
const LIT: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
};

export function drawLed(ctx: Ctx, x: number, y: number, ch: string): void {
  for (const s of 'abcdefg') {
    const [sx, sy, w, h] = SEGMENTS[s];
    rect(ctx, x + sx, y + sy, w, h, C.ledOff);
  }
  for (const s of LIT[ch] ?? '') {
    const [sx, sy, w, h] = SEGMENTS[s];
    rect(ctx, x + sx, y + sy, w, h, C.ledOn);
  }
}
