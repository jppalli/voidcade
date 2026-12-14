import { INGREDIENTS, type IngredientId } from '../data/ingredients';
import { capacityMl, type Recipe } from '../data/recipes';
import { clamp, hexToRgb, type RGB } from './color';
import { scoreDrink, type ScoreResult } from './scoring';

export type Mode = 'guided' | 'memory';

export interface Layer {
  ing: IngredientId;
  ml: number;
}

/** One drink being poured: what is in the glass, in order, and how it scores. */
export class Session {
  readonly layers: Layer[] = [];
  readonly capacity: number;
  volume = 0;
  peeked = false;

  constructor(
    readonly recipe: Recipe,
    readonly mode: Mode,
  ) {
    this.capacity = capacityMl(recipe);
  }

  get full(): boolean {
    return this.volume >= this.capacity - 1e-6;
  }

  /** Total ml of one ingredient in the glass, across all its layers. */
  poured(ing: IngredientId): number {
    let sum = 0;
    for (const l of this.layers) if (l.ing === ing) sum += l.ml;
    return sum;
  }

  totals(): Partial<Record<IngredientId, number>> {
    const out: Partial<Record<IngredientId, number>> = {};
    for (const l of this.layers) out[l.ing] = (out[l.ing] ?? 0) + l.ml;
    return out;
  }

  /** Adds liquid on top. Returns the amount that fit, which is less than asked once the glass is full. */
  pour(ing: IngredientId, ml: number): number {
    const take = clamp(ml, 0, this.capacity - this.volume);
    if (take <= 0) return 0;
    const top = this.layers[this.layers.length - 1];
    if (top && top.ing === ing) top.ml += take;
    else this.layers.push({ ing, ml: take });
    this.volume += take;
    return take;
  }

  reset(): void {
    this.layers.length = 0;
    this.volume = 0;
  }

  score(): ScoreResult {
    return scoreDrink(this.recipe, this.totals(), { peeked: this.peeked, memory: this.mode === 'memory' });
  }
}

/** Colour of the stirred drink: ingredients weighted by volume and opacity. */
export function mixLayers(layers: readonly Layer[]): { rgb: RGB; alpha: number } {
  let wr = 0;
  let wg = 0;
  let wb = 0;
  let w = 0;
  let ml = 0;
  for (const l of layers) {
    const ing = INGREDIENTS[l.ing];
    const [r, g, b] = hexToRgb(ing.color);
    const k = l.ml * ing.alpha;
    wr += r * k;
    wg += g * k;
    wb += b * k;
    w += k;
    ml += l.ml;
  }
  if (w <= 0 || ml <= 0) return { rgb: [200, 200, 200], alpha: 0.3 };
  return { rgb: [wr / w, wg / w, wb / w], alpha: clamp((w / ml) * 1.1 + 0.06, 0.25, 1) };
}
