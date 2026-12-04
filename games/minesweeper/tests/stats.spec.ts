import { describe, expect, it } from 'vitest';
import { defaultSaved, emptyStats, parseSaved, recordStart, recordWin } from '../src/game/stats';

const modes = ['beginner', 'intermediate', 'expert'];

describe('best times', () => {
  it('records the first win as a best, and only faster wins after that', () => {
    const a = recordWin(emptyStats(), 80);
    expect(a.newBest).toBe(true);
    expect(a.stats).toEqual({ best: 80, won: 1, played: 0 });
    const b = recordWin(a.stats, 95);
    expect(b.newBest).toBe(false);
    expect(b.stats.best).toBe(80);
    const c = recordWin(b.stats, 60);
    expect(c.newBest).toBe(true);
    expect(c.stats).toMatchObject({ best: 60, won: 3 });
  });

  it('counts a tie as not a new best', () => {
    expect(recordWin({ best: 50, won: 1, played: 1 }, 50).newBest).toBe(false);
  });

  it('counts games started', () => {
    expect(recordStart(emptyStats()).played).toBe(1);
  });
});

describe('saved data', () => {
  it('gives defaults for nothing and for damage, without throwing', () => {
    for (const raw of [null, '', 'not json', 'null', '[]', '{"mode":5}', '{"stats":7}']) {
      expect(parseSaved(raw, modes)).toEqual(defaultSaved(modes));
    }
  });

  it('round-trips valid data', () => {
    const saved = defaultSaved(modes);
    saved.mode = 'expert';
    saved.sound = false;
    saved.stats.expert = { best: 212, won: 3, played: 9 };
    expect(parseSaved(JSON.stringify(saved), modes)).toEqual(saved);
  });

  it('drops bad values and unknown modes', () => {
    const raw = JSON.stringify({
      mode: 'nightmare',
      sound: 'yes',
      stats: { beginner: { best: -4, won: 99, played: 5 }, expert: { best: 5000, won: 1.5, played: 'x' } },
    });
    const out = parseSaved(raw, modes);
    expect(out.mode).toBe('beginner');
    expect(out.sound).toBe(true);
    expect(out.stats.beginner).toEqual({ best: null, won: 5, played: 5 });
    expect(out.stats.expert).toEqual({ best: null, won: 0, played: 0 });
  });
});
