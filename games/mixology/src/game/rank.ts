import type { L } from '../i18n';
import type { Progress } from './progress';

export interface Rank {
  /** Total stars needed. */
  at: number;
  name: L;
}

export const RANKS: Rank[] = [
  { at: 0, name: { en: 'Barback', es: 'Ayudante de barra' } },
  { at: 6, name: { en: 'Bartender', es: 'Bartender' } },
  { at: 14, name: { en: 'Mixologist', es: 'Mixólogo' } },
  { at: 24, name: { en: 'Head Bartender', es: 'Jefe de barra' } },
  { at: 36, name: { en: 'Master Mixologist', es: 'Maestro mixólogo' } },
  { at: 48, name: { en: 'Legend', es: 'Leyenda' } },
];

export function totalStars(p: Progress): number {
  let sum = 0;
  for (const v of Object.values(p.stars)) sum += v.guided + v.memory;
  return sum;
}

/** Current rank, the next one (null at the top) and progress 0 to 1 toward it. */
export function rankFor(stars: number): { rank: Rank; next: Rank | null; progress: number } {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (stars >= RANKS[i].at) idx = i;
  const rank = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const progress = next ? (stars - rank.at) / (next.at - rank.at) : 1;
  return { rank, next, progress };
}
