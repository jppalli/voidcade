import { describe, expect, it } from 'vitest';
import { RECIPES, RECIPE_BY_ID, capacityMl, totalMl } from '../src/data/recipes';
import { INGREDIENTS, DECOYS } from '../src/data/ingredients';
import { GLASSES, GlassVolume } from '../src/game/glass';
import { Flow, POUR } from '../src/game/pour';
import { Session, mixLayers } from '../src/game/session';
import { gradeFor, scoreDrink, tolerance } from '../src/game/scoring';
import { parseProgress, recordStars, defaultProgress } from '../src/game/progress';
import { RANKS, rankFor, totalStars } from '../src/game/rank';

describe('recipes', () => {
  it('only use known ingredients and never list one twice', () => {
    for (const r of RECIPES) {
      const ids = r.steps.map((s) => s.ing);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(INGREDIENTS[id]).toBeDefined();
    }
  });

  it('match the IBA quantities for the official recipes', () => {
    const q = (id: string) => RECIPE_BY_ID[id].steps.map((s) => [s.ing, s.ml]);
    expect(q('negroni')).toEqual([['gin', 30], ['campari', 30], ['sweetVermouth', 30]]);
    expect(q('boulevardier')).toEqual([['bourbon', 45], ['campari', 30], ['sweetVermouth', 30]]);
    expect(q('garibaldi')).toEqual([['campari', 45], ['orangeJuice', 150]]);
    expect(q('americano')[0]).toEqual(['campari', 30]);
    expect(q('jungle-bird')).toEqual([['rum', 45], ['campari', 22.5], ['pineappleJuice', 45], ['limeJuice', 15], ['demerara', 15]]);
  });

  it('every recipe has Campari and enough decoys remain for the memory shelf', () => {
    for (const r of RECIPES) {
      expect(r.steps.some((s) => s.ing === 'campari')).toBe(true);
      const used = new Set(r.steps.map((s) => s.ing));
      expect(DECOYS.filter((d) => !used.has(d)).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('leave 30 percent headroom in the glass', () => {
    const neg = RECIPE_BY_ID['negroni'];
    expect(totalMl(neg)).toBe(90);
    expect(capacityMl(neg)).toBe(117);
  });
});

describe('glass volume', () => {
  it.each(Object.values(GLASSES))('maps ml to level and back for the $kind glass', (spec) => {
    const vol = new GlassVolume(spec, 120);
    expect(vol.level(0)).toBe(0);
    expect(vol.level(120)).toBeCloseTo(1, 5);
    for (const ml of [10, 33, 60, 99]) expect(vol.volume(vol.level(ml))).toBeCloseTo(ml, 1);
    let prev = -1;
    for (let ml = 0; ml <= 120; ml += 5) {
      const l = vol.level(ml);
      expect(l).toBeGreaterThanOrEqual(prev);
      prev = l;
    }
  });

  it('fills a coupe faster near the rim than at the bottom', () => {
    const vol = new GlassVolume(GLASSES.coupe, 100);
    expect(vol.level(10)).toBeGreaterThan(vol.level(100) - vol.level(90));
  });
});

describe('pouring', () => {
  const run = (hold: number, tail = 1) => {
    const f = new Flow();
    let ml = 0;
    f.press();
    for (let t = 0; t < hold; t += 1 / 60) ml += f.step(1 / 60);
    f.release();
    for (let t = 0; t < tail; t += 1 / 60) ml += f.step(1 / 60);
    return ml;
  };

  it('gives a small drop for a quick tap', () => {
    const ml = run(0.08);
    expect(ml).toBeGreaterThan(1);
    expect(ml).toBeLessThan(4);
  });

  it('speeds up the longer you hold, up to the maximum rate', () => {
    const f = new Flow();
    f.press();
    for (let i = 0; i < 60 * 3; i++) f.step(1 / 60);
    expect(f.flow).toBeGreaterThan(POUR.maxRate - 1);
    expect(f.flow).toBeLessThanOrEqual(POUR.maxRate + 1e-6);
  });

  it('pours 30 ml in a few seconds at most and stops fully after release', () => {
    expect(run(1.2)).toBeGreaterThan(25);
    const f = new Flow();
    f.press();
    f.step(0.5);
    f.release();
    for (let i = 0; i < 120; i++) f.step(1 / 60);
    expect(f.flow).toBe(0);
    expect(f.active).toBe(false);
  });

  it('cut() stops immediately', () => {
    const f = new Flow();
    f.press();
    f.step(0.5);
    f.cut();
    expect(f.step(0.1)).toBe(0);
  });
});

describe('session', () => {
  it('merges consecutive pours of the same ingredient and tracks totals', () => {
    const s = new Session(RECIPE_BY_ID['negroni'], 'guided');
    s.pour('gin', 10);
    s.pour('gin', 5);
    s.pour('campari', 7);
    s.pour('gin', 3);
    expect(s.layers).toEqual([
      { ing: 'gin', ml: 15 },
      { ing: 'campari', ml: 7 },
      { ing: 'gin', ml: 3 },
    ]);
    expect(s.poured('gin')).toBe(18);
    expect(s.volume).toBe(25);
  });

  it('clamps at the glass capacity', () => {
    const s = new Session(RECIPE_BY_ID['negroni'], 'guided');
    expect(s.pour('gin', 500)).toBe(s.capacity);
    expect(s.full).toBe(true);
    expect(s.pour('gin', 1)).toBe(0);
  });

  it('mixes colours by volume, so Negroni lands in a deep red', () => {
    const s = new Session(RECIPE_BY_ID['negroni'], 'guided');
    for (const st of s.recipe.steps) s.pour(st.ing, st.ml);
    const { rgb, alpha } = mixLayers(s.layers);
    expect(rgb[0]).toBeGreaterThan(rgb[1] * 2);
    expect(rgb[0]).toBeGreaterThan(rgb[2] * 2);
    expect(alpha).toBeGreaterThan(0.6);
  });
});

describe('scoring', () => {
  const neg = RECIPE_BY_ID['negroni'];

  it('grades by tolerance', () => {
    expect(tolerance(30)).toBeCloseTo(2.4);
    expect(tolerance(10)).toBe(2);
    expect(gradeFor(30, 31)).toBe('perfect');
    expect(gradeFor(30, 27.5)).toBe('close');
    expect(gradeFor(30, 45)).toBe('off');
    expect(gradeFor(30, 0)).toBe('missing');
  });

  it('gives three stars for a flawless drink', () => {
    const r = scoreDrink(neg, { gin: 30, campari: 29, sweetVermouth: 31.5 }, { peeked: false, memory: false });
    expect(r.stars).toBe(3);
    expect(r.accuracy).toBe(1);
  });

  it('drops a star for sloppy pours and punishes wrong ingredients', () => {
    const sloppy = scoreDrink(neg, { gin: 36, campari: 24, sweetVermouth: 30 }, { peeked: false, memory: false });
    expect(sloppy.stars).toBe(2);
    const wrong = scoreDrink(neg, { gin: 30, campari: 30, sweetVermouth: 30, aperol: 20 }, { peeked: false, memory: false });
    expect(wrong.extras).toEqual([{ ing: 'aperol', ml: 20 }]);
    expect(wrong.stars).toBeLessThan(3);
  });

  it('gives no stars for an empty glass', () => {
    const r = scoreDrink(neg, {}, { peeked: false, memory: false });
    expect(r.stars).toBe(0);
    expect(r.items.every((i) => i.grade === 'missing')).toBe(true);
  });

  it('caps a peeked memory drink at two stars', () => {
    const totals = { gin: 30, campari: 30, sweetVermouth: 30 };
    expect(scoreDrink(neg, totals, { peeked: true, memory: true }).stars).toBe(2);
    expect(scoreDrink(neg, totals, { peeked: true, memory: false }).stars).toBe(3);
  });
});

describe('rank', () => {
  it('moves up at each threshold and reports progress toward the next', () => {
    expect(rankFor(0).rank.name.en).toBe('Barback');
    expect(rankFor(0).progress).toBe(0);
    expect(rankFor(3).progress).toBeCloseTo(0.5);
    expect(rankFor(6).rank.name.en).toBe('Bartender');
    expect(rankFor(47).rank.name.en).toBe('Master Mixologist');
    const top = rankFor(48);
    expect(top.rank.name.en).toBe('Legend');
    expect(top.next).toBeNull();
    expect(top.progress).toBe(1);
  });

  it('counts stars across both modes', () => {
    const p = defaultProgress();
    p.stars['negroni'] = { guided: 3, memory: 1 };
    p.stars['americano'] = { guided: 2, memory: 0 };
    expect(totalStars(p)).toBe(6);
  });

  it('keeps the maximum reachable stars equal to the top rank threshold', () => {
    expect(RECIPES.length * 3 * 2).toBe(RANKS[RANKS.length - 1].at);
  });
});

describe('progress', () => {
  it('survives corrupt storage', () => {
    expect(parseProgress('{nope')).toEqual(defaultProgress());
    expect(parseProgress(null)).toEqual(defaultProgress());
  });

  it('clamps stored values and keeps only valid settings', () => {
    const p = parseProgress(JSON.stringify({ stars: { negroni: { guided: 9, memory: -2 } }, mode: 'bogus', lang: 'es' }));
    expect(p.stars['negroni']).toEqual({ guided: 3, memory: 0 });
    expect(p.mode).toBe('guided');
    expect(p.lang).toBe('es');
  });

  it('only records improvements', () => {
    const p = defaultProgress();
    expect(recordStars(p, 'negroni', 'guided', 2)).toBe(true);
    expect(recordStars(p, 'negroni', 'guided', 1)).toBe(false);
    expect(p.stars['negroni'].guided).toBe(2);
    expect(p.stars['negroni'].memory).toBe(0);
  });
});
