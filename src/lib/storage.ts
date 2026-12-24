import type { AppData, AppState, Bag, Brew, Clock, Recipe, Settings, TasteTag, Timer } from './types';
import { parseIsoDay } from './format';
import { parseGrind } from './grind';
import { DEFAULT_SCHEDULE, LIMITS, scheduleError, waterFor } from './recipe';
import { ROASTS } from './bags';
import { TASTES } from './suggest';

/*
 * One strict parser guards both localStorage and imported backups. It throws an Error whose
 * message can be shown as is, so a damaged file never gets halfway into the app.
 */

type Obj = Record<string, unknown>;

function obj(v: unknown, what: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`${what} is missing or damaged`);
  return v as Obj;
}

function num(v: unknown, what: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${what} is not a number`);
  if (v < min || v > max) throw new Error(`${what} is ${v}, outside ${min} to ${max}`);
  return v;
}

function str(v: unknown, what: string, maxLength: number): string {
  if (typeof v !== 'string') throw new Error(`${what} is not text`);
  return v.slice(0, maxLength);
}

function bool(v: unknown, what: string): boolean {
  if (typeof v !== 'boolean') throw new Error(`${what} is not on or off`);
  return v;
}

function list(v: unknown, what: string): unknown[] {
  if (!Array.isArray(v)) throw new Error(`${what} is missing or damaged`);
  return v;
}

function parseRecipe(v: unknown, what: string): Recipe {
  const o = obj(v, what);
  const s = { ...obj(o.schedule, `${what} schedule`) };
  const grind = parseGrind(str(o.grind, `${what} grind`, 20));
  if (!grind.ok) throw new Error(`${what} grind: ${grind.error}`);
  // Saved before the wait existed. Give it the usual one, as long as 10 seconds of pouring still fit.
  if (s.mainRest === undefined && typeof s.mainEnd === 'number' && typeof s.bloomEnd === 'number') {
    s.mainRest = Math.max(0, Math.min(DEFAULT_SCHEDULE.mainRest, s.mainEnd - s.bloomEnd - LIMITS.stageSeconds.min));
  }
  const time = (key: string) => num(s[key], `${what} pour time`, 1, LIMITS.stageSeconds.max);
  const recipe: Recipe = {
    dose: num(o.dose, `${what} dose`, LIMITS.dose.min, LIMITS.dose.max),
    ratio: num(o.ratio, `${what} ratio`, LIMITS.ratio.min, LIMITS.ratio.max),
    grind: grind.value,
    schedule: {
      bloomMultiple: num(s.bloomMultiple, `${what} bloom`, LIMITS.bloomMultiple.min, LIMITS.bloomMultiple.max),
      mainPct: num(s.mainPct, `${what} first pour`, LIMITS.mainPct.min, LIMITS.mainPct.max),
      bloomEnd: time('bloomEnd'),
      mainEnd: time('mainEnd'),
      mainRest: num(s.mainRest, `${what} wait`, LIMITS.restSeconds.min, LIMITS.restSeconds.max),
      finalEnd: time('finalEnd'),
    },
    finalSwirl: bool(o.finalSwirl, `${what} final swirl`),
  };
  const err = scheduleError(recipe);
  if (err) throw new Error(`${what}: ${err}`);
  return recipe;
}

function parseBag(v: unknown, i: number): Bag {
  const what = `Bag ${i + 1}`;
  const o = obj(v, what);
  const roast = ROASTS.find((r) => r.value === o.roast);
  if (!roast) throw new Error(`${what} has an unknown roast level`);
  const roastDate = o.roastDate === null ? null : str(o.roastDate, `${what} roast date`, 10);
  if (roastDate !== null && parseIsoDay(roastDate) === null) throw new Error(`${what} has an invalid roast date`);
  const name = str(o.name, `${what} name`, 60).trim();
  if (!name) throw new Error(`${what} has no name`);
  return {
    id: str(o.id, `${what} id`, 80),
    name,
    roast: roast.value,
    roastDate,
    startGrams: num(o.startGrams, `${what} weight`, LIMITS.bagGrams.min, LIMITS.bagGrams.max),
    adjustGrams: num(o.adjustGrams, `${what} correction`, -1e6, 1e6),
    isGuess: o.isGuess === true,
  };
}

function parseBrew(v: unknown, i: number): Brew {
  const what = `Brew ${i + 1}`;
  const o = obj(v, what);
  const recipe = parseRecipe(o.recipe, what);
  const tags = list(o.tags, `${what} taste tags`).map((t) => {
    if (!TASTES.some((x) => x.value === t)) throw new Error(`${what} has an unknown taste tag`);
    return t as TasteTag;
  });
  const rating = o.rating === null ? null : num(o.rating, `${what} rating`, 1, 5);
  if (rating !== null && !Number.isInteger(rating)) throw new Error(`${what} rating is not a whole number`);
  return {
    id: str(o.id, `${what} id`, 80),
    at: num(o.at, `${what} date`, 0, 8.64e15),
    bagId: o.bagId === null ? null : str(o.bagId, `${what} bag`, 80),
    beanName: str(o.beanName, `${what} bean`, 60),
    recipe,
    water: waterFor(recipe.dose, recipe.ratio),
    totalMs: num(o.totalMs, `${what} time`, LIMITS.totalMs.min, LIMITS.totalMs.max),
    tags: [...new Set(tags)],
    rating,
    note: str(o.note, `${what} note`, 200),
    sample: o.sample === true,
  };
}

function parseSettings(v: unknown): Settings {
  const o = obj(v, 'Settings');
  const windowMin = num(o.windowMin, 'Window start', 30, 1200);
  return {
    theme: o.theme === 'light' ? 'light' : 'dark',
    sound: bool(o.sound, 'Chimes'),
    windowMin,
    windowMax: num(o.windowMax, 'Window end', windowMin + 10, 1200),
    secondsPerGram: num(o.secondsPerGram, 'Seconds per gram', 0, 20),
  };
}

function unique<T extends { id: string }>(items: T[], what: string): T[] {
  if (new Set(items.map((x) => x.id)).size !== items.length) throw new Error(`Two ${what} share the same id`);
  return items;
}

export function parseData(v: unknown): AppData {
  const o = obj(v, 'Data');
  const bags = unique(list(o.bags, 'Bags').map(parseBag), 'bags');
  return {
    recipe: parseRecipe(o.recipe, 'Recipe'),
    bags,
    activeBagId: bags.some((b) => b.id === o.activeBagId) ? (o.activeBagId as string) : (bags[0]?.id ?? null),
    brews: unique(list(o.brews, 'Brews').map(parseBrew), 'brews').sort((a, b) => b.at - a.at),
    settings: parseSettings(o.settings),
    demoDismissed: o.demoDismissed === true,
  };
}

function parseTimer(v: unknown, data: AppData): Timer {
  try {
    const o = obj(v, 'Timer');
    const c = obj(o.clock, 'Clock');
    const clock: Clock = {
      bankedMs: num(c.bankedMs, 'Clock', 0, 1e12),
      startedAt: c.startedAt === null ? null : num(c.startedAt, 'Clock', 0, 8.64e15),
    };
    if (o.phase === 'active') {
      return { phase: 'active', clock, recipe: parseRecipe(o.recipe, 'Timer'), bagId: typeof o.bagId === 'string' ? o.bagId : null };
    }
    if (o.phase === 'review' && data.brews.some((b) => b.id === o.brewId)) {
      return { phase: 'review', clock, brewId: o.brewId as string };
    }
  } catch {
    // An unreadable timer is not worth losing the log over.
  }
  return { phase: 'idle' };
}

export function parseState(v: unknown): AppState {
  const data = parseData(v);
  return { ...data, timer: parseTimer((v as Obj).timer, data) };
}

export function serializeBackup(state: AppState, now: number): string {
  const { timer: _timer, ...data } = state;
  return JSON.stringify({ app: 'pourlog', version: 1, exportedAt: new Date(now).toISOString(), data }, null, 2);
}

export function parseBackup(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t valid JSON');
  }
  const o = obj(raw, 'Backup');
  if (o.app !== 'pourlog') throw new Error('That file isn’t a PourLog backup');
  if (o.version !== 1) throw new Error('That backup is from a different version of PourLog');
  return parseData(o.data);
}
