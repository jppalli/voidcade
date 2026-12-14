/** A cell offset inside a piece: [row, col]. */
export type Cell = readonly [number, number];

export type Flavor = 'milk' | 'dark' | 'white' | 'ruby' | 'matcha' | 'caramel';
export const FLAVORS: Flavor[] = ['milk', 'dark', 'white', 'ruby', 'matcha', 'caramel'];

export interface Shape {
  cells: Cell[];
  w: number;
  h: number;
}

export interface Piece extends Shape {
  id: number;
  flavor: Flavor;
}

/** Shifts cells so the top-left of their bounding box is [0, 0] and sorts them row by row. */
export function normalize(cells: readonly Cell[]): Shape {
  let r0 = Infinity;
  let c0 = Infinity;
  let r1 = -Infinity;
  let c1 = -Infinity;
  for (const [r, c] of cells) {
    r0 = Math.min(r0, r);
    c0 = Math.min(c0, c);
    r1 = Math.max(r1, r);
    c1 = Math.max(c1, c);
  }
  const out = cells.map(([r, c]) => [r - r0, c - c0] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { cells: out, w: c1 - c0 + 1, h: r1 - r0 + 1 };
}

function parse(pattern: string): Cell[] {
  const cells: Cell[] = [];
  pattern.split('/').forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === '#') cells.push([r, c]);
  });
  return cells;
}

const rotate = (s: Shape): Shape => normalize(s.cells.map(([r, c]) => [c, s.h - 1 - r] as const));
const keyOf = (s: Shape): string => s.cells.map((c) => c.join(',')).join(';');

export interface Template extends Shape {
  weight: number;
}

// Bars first (they read as KitKat fingers), plus a few L and T shapes for variety.
// Weights are per base shape and get shared between its distinct rotations.
const BASE: [string, number][] = [
  ['#', 2],
  ['##', 5],
  ['###', 4],
  ['####', 3],
  ['#####', 1.2],
  ['##/##', 3.5],
  ['###/###', 2],
  ['###/###/###', 0.9],
  ['#./##', 3],
  ['#./#./##', 2],
  ['###/.#.', 2],
  ['#../#../###', 1],
];

export const TEMPLATES: Template[] = BASE.flatMap(([pattern, weight]) => {
  const variants: Shape[] = [];
  const seen = new Set<string>();
  let s = normalize(parse(pattern));
  for (let k = 0; k < 4; k++) {
    const key = keyOf(s);
    if (!seen.has(key)) {
      seen.add(key);
      variants.push(s);
    }
    s = rotate(s);
  }
  return variants.map((v) => ({ ...v, weight: weight / variants.length }));
});

const TOTAL_WEIGHT = TEMPLATES.reduce((a, t) => a + t.weight, 0);

export function pickTemplate(rand: () => number): Template {
  let x = rand() * TOTAL_WEIGHT;
  for (const t of TEMPLATES) {
    x -= t.weight;
    if (x <= 0) return t;
  }
  return TEMPLATES[TEMPLATES.length - 1];
}

export function isConnected(cells: readonly Cell[]): boolean {
  if (cells.length === 0) return false;
  const set = new Set(cells.map((c) => c.join(',')));
  const seen = new Set<string>([cells[0].join(',')]);
  const stack: Cell[] = [cells[0]];
  while (stack.length) {
    const [r, c] = stack.pop()!;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const k = `${r + dr},${c + dc}`;
      if (set.has(k) && !seen.has(k)) {
        seen.add(k);
        stack.push([r + dr, c + dc]);
      }
    }
  }
  return seen.size === cells.length;
}

/**
 * Snaps a piece in two, the way you'd break a KitKat: a straight cut across it, as even as possible,
 * keeping both halves in one piece. Cells keep their original offsets so the halves can animate apart.
 */
export function splitCells(cells: readonly Cell[]): [Cell[], Cell[]] | null {
  if (cells.length < 2) return null;
  const shape = normalize(cells);
  let best: [Cell[], Cell[]] | null = null;
  let bestScore = Infinity;
  for (const axis of [0, 1] as const) {
    const span = axis === 0 ? shape.h : shape.w;
    const longer = span >= (axis === 0 ? shape.w : shape.h);
    for (let k = 1; k < span; k++) {
      const a = shape.cells.filter((c) => c[axis] < k);
      const b = shape.cells.filter((c) => c[axis] >= k);
      if (!a.length || !b.length || !isConnected(a) || !isConnected(b)) continue;
      // Prefer even halves, then cuts across the longer side.
      const score = Math.abs(a.length - b.length) * 2 + (longer ? 0 : 1);
      if (score < bestScore) {
        bestScore = score;
        best = [a, b];
      }
    }
  }
  if (best) return best;
  // Odd shapes: break off a single end cell that leaves the rest whole.
  for (const cell of shape.cells) {
    const rest = shape.cells.filter((c) => c !== cell);
    if (isConnected(rest)) return [[cell], rest];
  }
  return null;
}

/** Small seeded PRNG so a game can be replayed in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
