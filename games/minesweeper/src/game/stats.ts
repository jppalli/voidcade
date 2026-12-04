/** Saved settings and best times. Pure functions, so they are unit tested. */

export interface ModeStats {
  /** Fastest win in seconds, or null. */
  best: number | null;
  won: number;
  played: number;
}

export interface Saved {
  mode: string;
  sound: boolean;
  stats: Record<string, ModeStats>;
}

export const emptyStats = (): ModeStats => ({ best: null, won: 0, played: 0 });

export function defaultSaved(modes: string[]): Saved {
  return { mode: modes[0], sound: true, stats: Object.fromEntries(modes.map((m) => [m, emptyStats()])) };
}

const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e9 ? v : 0);

/** Reads saved data. Anything missing or damaged falls back to the defaults. Never throws. */
export function parseSaved(raw: string | null, modes: string[]): Saved {
  const out = defaultSaved(modes);
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as Partial<Saved> | null;
    if (!data || typeof data !== 'object') return out;
    if (typeof data.mode === 'string' && modes.includes(data.mode)) out.mode = data.mode;
    if (typeof data.sound === 'boolean') out.sound = data.sound;
    for (const id of modes) {
      const s = data.stats?.[id];
      if (!s || typeof s !== 'object') continue;
      const played = count(s.played);
      const best = typeof s.best === 'number' && Number.isInteger(s.best) && s.best >= 1 && s.best <= 999 ? s.best : null;
      out.stats[id] = { best, played, won: Math.min(count(s.won), played) };
    }
  } catch {
    return defaultSaved(modes);
  }
  return out;
}

export function recordStart(s: ModeStats): ModeStats {
  return { ...s, played: s.played + 1 };
}

export function recordWin(s: ModeStats, seconds: number): { stats: ModeStats; newBest: boolean } {
  const newBest = s.best === null || seconds < s.best;
  return { stats: { ...s, won: s.won + 1, best: newBest ? seconds : s.best }, newBest };
}
