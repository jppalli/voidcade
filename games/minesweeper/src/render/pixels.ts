/** Tiny pixel-drawing helpers. All coordinates are logical pixels; the renderer scales them up. */

export type Ctx = CanvasRenderingContext2D;
/** Light and dark colour of one ring of a bevel. */
export type Ring = readonly [light: string, dark: string];

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function px(ctx: Ctx, x: number, y: number, color: string): void {
  rect(ctx, x, y, 1, 1, color);
}

/**
 * Draws nested one-pixel rings. Each ring has a light colour on its top and left and a dark colour
 * on its bottom and right. The top-right and bottom-left corners take the dark colour, which gives
 * the classic mitred look.
 */
export function bevel(ctx: Ctx, x: number, y: number, w: number, h: number, rings: readonly Ring[]): void {
  rings.forEach(([light, dark], i) => {
    const x0 = x + i;
    const y0 = y + i;
    const x1 = x + w - 1 - i;
    const y1 = y + h - 1 - i;
    rect(ctx, x0, y0, x1 - x0, 1, light);
    rect(ctx, x0, y0, 1, y1 - y0, light);
    rect(ctx, x0, y1, x1 - x0 + 1, 1, dark);
    rect(ctx, x1, y0, 1, y1 - y0 + 1, dark);
  });
}

/** Draws a picture from text rows. Each character looks up a colour; unknown characters are see-through. */
export function drawMap(ctx: Ctx, map: readonly string[], colors: Readonly<Record<string, string>>, ox: number, oy: number): void {
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = colors[row[x]];
      if (c) px(ctx, ox + x, oy + y, c);
    }
  });
}

export function lerpColor(a: string, b: string, t: number): string {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const m = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t);
  return `rgb(${m(0)},${m(1)},${m(2)})`;
}
