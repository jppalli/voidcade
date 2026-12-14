import type { IngredientId } from '../data/ingredients';
import type { Recipe } from '../data/recipes';

export type Grade = 'perfect' | 'close' | 'off' | 'missing';

export interface ItemScore {
  ing: IngredientId;
  target: number;
  poured: number;
  /** poured minus target, in ml. */
  diff: number;
  grade: Grade;
  /** 0 to 1. */
  points: number;
}

export interface ScoreResult {
  items: ItemScore[];
  /** Ingredients poured that are not in the recipe. */
  extras: { ing: IngredientId; ml: number }[];
  /** 0 to 1. */
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
  peeked: boolean;
}

/** Allowed error for a "perfect" pour: 8 percent of the measure, never tighter than 2 ml. */
export const tolerance = (target: number): number => Math.max(2, target * 0.08);

export function gradeFor(target: number, poured: number): Grade {
  if (poured <= 0.05) return 'missing';
  const err = Math.abs(poured - target);
  const tol = tolerance(target);
  if (err <= tol) return 'perfect';
  if (err <= tol * 2.5) return 'close';
  return 'off';
}

export function scoreDrink(
  recipe: Recipe,
  totals: Partial<Record<IngredientId, number>>,
  opts: { peeked: boolean; memory: boolean },
): ScoreResult {
  const items: ItemScore[] = recipe.steps.map((s) => {
    const poured = totals[s.ing] ?? 0;
    const diff = poured - s.ml;
    const grade = gradeFor(s.ml, poured);
    const tol = tolerance(s.ml);
    const points =
      grade === 'missing' ? 0 : grade === 'perfect' ? 1 : Math.max(0, 1 - (Math.abs(diff) - tol) / (s.ml * 0.6));
    return { ing: s.ing, target: s.ml, poured, diff, grade, points };
  });

  const inRecipe = new Set(recipe.steps.map((s) => s.ing));
  const extras = (Object.entries(totals) as [IngredientId, number][])
    .filter(([ing, ml]) => !inRecipe.has(ing) && ml > 0.05)
    .map(([ing, ml]) => ({ ing, ml }));

  const mean = items.reduce((a, i) => a + i.points, 0) / items.length;
  const accuracy = Math.max(0, mean - 0.2 * extras.length);

  let stars: 0 | 1 | 2 | 3 = accuracy >= 0.93 && extras.length === 0 ? 3 : accuracy >= 0.75 ? 2 : accuracy >= 0.45 ? 1 : 0;
  const peeked = opts.memory && opts.peeked;
  if (peeked && stars === 3) stars = 2;

  return { items, extras, accuracy, stars, peeked };
}
