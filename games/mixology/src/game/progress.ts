import type { Lang } from '../i18n';
import type { Mode } from './session';

export interface Progress {
  /** Best stars per recipe and mode. */
  stars: Record<string, { guided: number; memory: number }>;
  mode: Mode;
  sound: boolean;
  lang: Lang | null;
  /** The first-time "hold to pour" bubble has been dismissed. */
  seenHold: boolean;
}

const KEY = 'mixology:v1';

export function defaultProgress(): Progress {
  return { stars: {}, mode: 'guided', sound: true, lang: null, seenHold: false };
}

export function parseProgress(raw: string | null): Progress {
  const out = defaultProgress();
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as Partial<Progress>;
    if (data.mode === 'guided' || data.mode === 'memory') out.mode = data.mode;
    if (typeof data.sound === 'boolean') out.sound = data.sound;
    if (data.lang === 'en' || data.lang === 'es') out.lang = data.lang;
    if (typeof data.seenHold === 'boolean') out.seenHold = data.seenHold;
    if (data.stars && typeof data.stars === 'object') {
      for (const [id, v] of Object.entries(data.stars)) {
        const g = Number((v as { guided?: number }).guided);
        const m = Number((v as { memory?: number }).memory);
        out.stars[id] = {
          guided: Number.isFinite(g) ? Math.min(3, Math.max(0, Math.floor(g))) : 0,
          memory: Number.isFinite(m) ? Math.min(3, Math.max(0, Math.floor(m))) : 0,
        };
      }
    }
  } catch {
    /* corrupt data: start fresh */
  }
  return out;
}

/** Records a result and returns true when it beats the previous best. */
export function recordStars(p: Progress, id: string, mode: Mode, stars: number): boolean {
  const cur = p.stars[id] ?? { guided: 0, memory: 0 };
  const better = stars > cur[mode];
  if (better) cur[mode] = stars;
  p.stars[id] = cur;
  return better;
}

export interface ProgressStore {
  load(): Progress;
  save(p: Progress): void;
}

export function createStore(): ProgressStore {
  try {
    const probe = '__mixology_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return {
      load: () => parseProgress(window.localStorage.getItem(KEY)),
      save: (p) => {
        try {
          window.localStorage.setItem(KEY, JSON.stringify(p));
        } catch {
          /* storage full or blocked: keep playing */
        }
      },
    };
  } catch {
    let mem: Progress = defaultProgress();
    return { load: () => mem, save: (p) => void (mem = p) };
  }
}
