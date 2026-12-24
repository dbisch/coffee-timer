import { describe, expect, it } from 'vitest';
import { bagLevel } from './bags';
import { parseClock, parseIsoDay, fmtClock } from './format';
import { formatClicks, grindBatches, MAX_CLICKS, MIN_CLICKS, parseGrind, shiftGrind } from './grind';
import { DEFAULT_RECIPE, gramsAt, paceAt, scheduleError, stageIndexAt, stagesFor, verdictFor, windowFor } from './recipe';
import { seedData } from './seed';
import { parseBackup, parseData, parseState, serializeBackup } from './storage';
import { suggest, toggleTag } from './suggest';
import { crossedBoundary, elapsedMs, pauseClock, resumeClock } from './timer';
import type { AppState, Recipe, TasteTag } from './types';

const NOW = new Date(2026, 11, 23, 7, 0).getTime();
const WINDOW = { min: 210, max: 270 };
const recipe = (p: Partial<Recipe> = {}): Recipe => ({ ...DEFAULT_RECIPE, ...p });
const tip = (tags: TasteTag[], seconds: number, p: Partial<Recipe> = {}) =>
  suggest({ recipe: recipe(p), totalMs: seconds * 1000, tags }, WINDOW);

describe('C3 ESP grind notation', () => {
  it('rolls over after click 2 and after number 9', () => {
    expect(shiftGrind('1.6.2', 1)).toBe('1.7.0');
    expect(shiftGrind('1.6.2', 2)).toBe('1.7.1');
    expect(shiftGrind('1.7.0', -1)).toBe('1.6.2');
    expect(shiftGrind('1.9.2', 1)).toBe('2.0.0');
  });
  it('round-trips every setting', () => {
    for (let c = MIN_CLICKS; c <= MAX_CLICKS; c++) expect(parseGrind(formatClicks(c))).toMatchObject({ ok: true, clicks: c });
  });
  it('normalizes the short form and comma keypads', () => {
    expect(parseGrind('1.6')).toMatchObject({ ok: true, value: '1.6.0' });
    expect(parseGrind(' 1,6,2 ')).toMatchObject({ ok: true, value: '1.6.2' });
  });
  it.each(['', '1', '1.6.', '1.6.3', '1.10.0', '4.0.0', '-1.6.2', '1.6.2.1', 'abc', '0.0.0', '1..2'])('rejects %j', (v) => {
    expect(parseGrind(v).ok).toBe(false);
  });
  it('names the right next setting in the error', () => {
    expect(parseGrind('1.6.3')).toMatchObject({ error: expect.stringContaining('1.7.0') });
    expect(parseGrind('1.9.5')).toMatchObject({ error: expect.stringContaining('2.0.0') });
  });
  it('splits doses over the 20 g hopper', () => {
    expect(grindBatches(20).count).toBe(1);
    expect(grindBatches(20.5).count).toBe(2);
    expect(grindBatches(30)).toEqual({ count: 2, each: 15 });
    expect(grindBatches(45)).toEqual({ count: 3, each: 15 });
  });
});

describe('recipe', () => {
  it('scales the default schedule', () => {
    expect(stagesFor(recipe()).map((s) => [s.start, s.end, s.target])).toEqual([[0, 45, 40], [45, 105, 192], [105, 150, 320]]);
    expect(stagesFor(recipe({ dose: 30, ratio: 16.5 })).map((s) => s.target)).toEqual([60, 297, 495]);
  });
  it('switches stage exactly on the boundary', () => {
    const s = stagesFor(recipe());
    expect([0, 44.9, 45, 105, 149.9, 150].map((t) => stageIndexAt(s, t))).toEqual([0, 0, 1, 2, 2, 3]);
  });
  it('paces the main pours but not the bloom', () => {
    const s = stagesFor(recipe());
    expect([10, 45, 75, 105, 150].map((t) => paceAt(s, t))).toEqual([null, 40, null, 192, null]);
    expect([60, 74, 90].map((t) => paceAt(s, t))).toEqual([116, 187, null]);
  });
  it('fills the jug to the bloom, holds, then follows the pours', () => {
    const s = stagesFor(recipe());
    expect([0, 5, 10, 44, 60, 75, 104, 105, 150, 400].map((t) => gramsAt(s, t))).toEqual([0, 20, 40, 40, 116, 192, 192, 192, 320, 320]);
  });
  it('pours straight through when the wait is 0', () => {
    const s = stagesFor(recipe({ schedule: { ...DEFAULT_RECIPE.schedule, mainRest: 0 } }));
    expect([75, 104.9].map((t) => paceAt(s, t))).toEqual([116, 192]);
  });
  it('rejects impossible schedules', () => {
    const sch = DEFAULT_RECIPE.schedule;
    expect(scheduleError(recipe())).toBeNull();
    expect(scheduleError(recipe({ schedule: { ...sch, mainEnd: 40 } }))).toMatch(/First pour/);
    expect(scheduleError(recipe({ schedule: { ...sch, mainRest: 55 } }))).toMatch(/First pour/);
    expect(scheduleError(recipe({ ratio: 12, schedule: { ...sch, bloomMultiple: 4, mainPct: 30 } }))).toMatch(/bloom/);
  });
  it('moves the window with dose and judges in whole seconds', () => {
    const { settings } = seedData(NOW);
    expect(windowFor(20, settings)).toEqual(WINDOW);
    expect(windowFor(30, settings)).toEqual({ min: 240, max: 300 });
    expect(verdictFor(270_900, WINDOW).kind).toBe('ok');
    expect(verdictFor(271_000, WINDOW)).toEqual({ kind: 'long', by: 1 });
    expect(verdictFor(200_000, WINDOW)).toEqual({ kind: 'fast', by: 10 });
  });
});

describe('timer', () => {
  it('ignores ticks and pauses, and survives a long sleep', () => {
    let c = { bankedMs: 0, startedAt: 1000 as number | null };
    c = pauseClock(c, 31_000);
    expect(elapsedMs(c, 999_999)).toBe(30_000);
    c = resumeClock(c, 100_000);
    expect(elapsedMs(c, 100_000 + 600_000)).toBe(630_000);
  });
  it('never runs backwards if the system clock is changed', () => {
    expect(elapsedMs({ bankedMs: 5000, startedAt: 10_000 }, 2000)).toBe(5000);
  });
  it('chimes on a fresh crossing only', () => {
    expect(crossedBoundary(44_950, 45_050, [45, 105, 150])).toBe(0);
    expect(crossedBoundary(45_050, 45_150, [45, 105, 150])).toBe(-1);
    expect(crossedBoundary(44_000, 80_000, [45, 105, 150])).toBe(-1);
    expect(crossedBoundary(44_000, 150_500, [45, 105, 150])).toBe(2);
  });
});

describe('suggestions', () => {
  it('goes coarser for bitter, and further when it also ran long', () => {
    expect(tip(['bitter'], 240)!.next.grind).toBe('1.7.0');
    expect(tip(['bitter'], 300)!.next.grind).toBe('1.7.1');
  });
  it('drops the swirl and then moves only one click', () => {
    expect(tip(['bitter'], 300, { finalSwirl: true })!.next).toMatchObject({ grind: '1.7.0', finalSwirl: false });
  });
  it('adds water instead once the grind is at the coarse end', () => {
    expect(tip(['bitter'], 240, { grind: '1.7.2' })!.next).toMatchObject({ grind: '1.7.2', ratio: 16.5 });
  });
  it('goes one click finer for sour, or slower at the fine end', () => {
    expect(tip(['sour'], 240)!.next.grind).toBe('1.6.1');
    const slow = tip(['sour'], 200, { grind: '1.6.0' })!.next;
    expect(slow.grind).toBe('1.6.0');
    expect(slow.schedule).toMatchObject({ mainEnd: 115, finalEnd: 170 });
  });
  it('does not go finer when a sour brew already ran long', () => {
    expect(tip(['sour'], 300)!.changes).toEqual([]);
  });
  it('moves the ratio for strength', () => {
    expect(tip(['watery'], 240)!.next.ratio).toBe(15.5);
    expect(tip(['strong'], 240)!.next.ratio).toBe(16.5);
    expect(tip(['watery'], 240, { ratio: 15.5 })!.next).toMatchObject({ ratio: 15.5, grind: '1.6.1' });
  });
  it('uses drawdown alone before tasting, and stays quiet when on time', () => {
    expect(tip([], 280)!.next.grind).toBe('1.7.0');
    expect(tip([], 330)!.next.grind).toBe('1.7.1');
    expect(tip([], 200)!.next.grind).toBe('1.6.1');
    expect(tip([], 240)).toBeNull();
  });
  it('keeps a balanced recipe untouched even off-window, swirl included', () => {
    const r = recipe({ finalSwirl: true });
    expect(tip(['balanced'], 330, r)!.next).toEqual(r);
  });
  it('always returns a recipe the app would accept', () => {
    const tagSets: TasteTag[][] = [[], ['balanced'], ['bitter'], ['sour'], ['watery'], ['strong'], ['bitter', 'sour'], ['bitter', 'watery'], ['bitter', 'strong'], ['sour', 'watery'], ['sour', 'strong']];
    for (const tags of tagSets)
      for (const sec of [120, 240, 320])
        for (const grind of ['0.0.1', '1.6.0', '1.6.2', '1.7.2', '3.9.2'])
          for (const ratio of [12, 15.5, 16, 17.5, 20])
            for (const finalSwirl of [true, false]) {
              const s = tip(tags, sec, { grind, ratio, finalSwirl });
              if (!s) continue;
              expect(() => parseData({ ...seedData(NOW), recipe: s.next })).not.toThrow();
              if (s.next.ratio < ratio) expect(s.next.ratio).toBeGreaterThan(15);
            }
  });
  it('keeps contradictory tags apart', () => {
    expect(toggleTag(['bitter'], 'balanced')).toEqual(['balanced']);
    expect(toggleTag(['balanced'], 'sour')).toEqual(['sour']);
    expect(toggleTag(['watery', 'sour'], 'strong')).toEqual(['sour', 'strong']);
    expect(toggleTag(['sour'], 'sour')).toEqual([]);
  });
});

describe('bags', () => {
  it('derives grams and cups from the log', () => {
    const d = seedData(NOW);
    expect(bagLevel(d.bags[0]!, d.brews)).toMatchObject({ grams: 837, cups: 41, low: false });
    expect(bagLevel({ ...d.bags[0]!, startGrams: 169 }, d.brews)).toMatchObject({ grams: 99, cups: 4, low: true });
    expect(bagLevel({ ...d.bags[0]!, startGrams: 170 }, d.brews)).toMatchObject({ cups: 5, low: false });
    expect(bagLevel({ ...d.bags[0]!, startGrams: 50 }, d.brews)).toMatchObject({ grams: 0, cups: 0, low: true });
  });
});

describe('storage', () => {
  const state: AppState = { ...seedData(NOW), timer: { phase: 'idle' } };
  const mutate = (fn: (d: any) => void) => {
    const f = JSON.parse(serializeBackup(state, NOW));
    fn(f.data);
    return () => parseBackup(JSON.stringify(f));
  };
  it('round-trips a backup', () => {
    const { timer: _t, ...data } = state;
    expect(parseBackup(serializeBackup(state, NOW))).toEqual(data);
  });
  it('rejects damaged or invalid files with a reason', () => {
    expect(() => parseBackup('nope')).toThrow(/JSON/);
    expect(() => parseBackup('{}')).toThrow(/PourLog backup/);
    expect(mutate((d) => (d.brews[0].recipe.dose = 0))).toThrow(/Brew 1 dose/);
    expect(mutate((d) => (d.brews[1].recipe.grind = '1.6.7'))).toThrow(/Brew 2 grind/);
    expect(mutate((d) => (d.bags[0].startGrams = -5))).toThrow(/Bag 1 weight/);
    expect(mutate((d) => (d.bags[0].roastDate = '2026-02-31'))).toThrow(/roast date/);
    expect(mutate((d) => (d.brews[1].id = d.brews[0].id))).toThrow(/same id/);
  });
  it('gives schedules saved before the wait existed a wait that fits', () => {
    const old = (mainEnd: number) => {
      const f = JSON.parse(serializeBackup(state, NOW));
      delete f.data.recipe.schedule.mainRest;
      f.data.recipe.schedule.mainEnd = mainEnd;
      return parseBackup(JSON.stringify(f)).recipe.schedule.mainRest;
    };
    expect([old(105), old(65), old(55)]).toEqual([30, 10, 0]);
  });
  it('restores a brew in progress, and drops an unreadable timer', () => {
    const active = { ...state, timer: { phase: 'active', clock: { bankedMs: 0, startedAt: NOW }, recipe: DEFAULT_RECIPE, bagId: 'bag-cubano' } };
    expect(parseState(JSON.parse(JSON.stringify(active))).timer).toEqual(active.timer);
    expect(parseState({ ...state, timer: { phase: 'active' } }).timer.phase).toBe('idle');
  });
});

describe('format', () => {
  it('reads and writes clock times', () => {
    expect([0, 65, 599.9, 3725].map(fmtClock)).toEqual(['0:00', '1:05', '9:59', '1:02:05']);
    expect(['4:05', '245', '0:45', '4:5', '4:75', '', '-1', 'x'].map(parseClock)).toEqual([245, 245, 45, null, null, null, null, null]);
  });
  it('rejects dates that do not exist', () => {
    expect(parseIsoDay('2026-02-30')).toBeNull();
    expect(parseIsoDay('2026-12-04')).not.toBeNull();
  });
});
