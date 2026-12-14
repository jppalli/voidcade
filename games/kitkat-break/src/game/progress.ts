import type { Lang } from '../i18n';
import type { Mode } from './game';

export interface Progress {
  best: Record<Mode, number>;
  sound: boolean;
  lang: Lang | null;
  /** The drag and tap-to-break tips have been learned. */
  seenTips: boolean;
  /** The first-time tutorial has been finished. */
  tutorialDone: boolean;
}

const KEY = 'kitkat-break:v1';

export const defaultProgress = (): Progress => ({ best: { timed: 0, endless: 0 }, sound: true, lang: null, seenTips: false, tutorialDone: false });

export function parseProgress(raw: string | null): Progress {
  const out = defaultProgress();
  if (!raw) return out;
  try {
    const d = JSON.parse(raw) as Partial<Progress>;
    for (const m of ['timed', 'endless'] as const) {
      const v = Number(d.best?.[m]);
      if (Number.isFinite(v) && v > 0) out.best[m] = Math.floor(v);
    }
    if (typeof d.sound === 'boolean') out.sound = d.sound;
    if (d.lang === 'en' || d.lang === 'es') out.lang = d.lang;
    if (typeof d.seenTips === 'boolean') out.seenTips = d.seenTips;
    if (typeof d.tutorialDone === 'boolean') out.tutorialDone = d.tutorialDone;
  } catch {
    /* corrupt data: start fresh */
  }
  return out;
}

export function createStore(): { load(): Progress; save(p: Progress): void } {
  try {
    window.localStorage.setItem('__kk_probe__', '1');
    window.localStorage.removeItem('__kk_probe__');
    return {
      load: () => parseProgress(window.localStorage.getItem(KEY)),
      save: (p) => {
        try {
          window.localStorage.setItem(KEY, JSON.stringify(p));
        } catch {
          /* storage full or blocked */
        }
      },
    };
  } catch {
    let mem = defaultProgress();
    return { load: () => mem, save: (p) => void (mem = p) };
  }
}
