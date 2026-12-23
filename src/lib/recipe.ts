import type { Recipe, Schedule, Settings } from './types';

export const LIMITS = {
  dose: { min: 5, max: 60 },
  ratio: { min: 12, max: 20 },
  bloomMultiple: { min: 1, max: 4 },
  mainPct: { min: 30, max: 90 },
  bagGrams: { min: 1, max: 5000 },
  stageSeconds: { min: 10, max: 600 },
  totalMs: { min: 1000, max: 24 * 3600 * 1000 },
} as const;

export const DOSE_CHIPS = [20, 30];
export const RATIO_CHIPS = [15.5, 16, 16.5, 17];

export const DEFAULT_SCHEDULE: Schedule = {
  bloomMultiple: 2,
  mainPct: 60,
  bloomEnd: 45,
  mainEnd: 105,
  finalEnd: 150,
};

export const DEFAULT_RECIPE: Recipe = {
  dose: 20,
  ratio: 16,
  grind: '1.6.2',
  schedule: DEFAULT_SCHEDULE,
  finalSwirl: false,
};

export function waterFor(dose: number, ratio: number): number {
  return Math.round(dose * ratio);
}

export interface Stage {
  name: string;
  start: number;
  end: number;
  /** What the scale should read when the stage's pour is done. */
  target: number;
}

export function stagesFor(recipe: Recipe): [Stage, Stage, Stage] {
  const { dose, ratio, schedule: s } = recipe;
  const water = waterFor(dose, ratio);
  return [
    { name: 'Bloom', start: 0, end: s.bloomEnd, target: Math.round(dose * s.bloomMultiple) },
    { name: 'First pour', start: s.bloomEnd, end: s.mainEnd, target: Math.round((water * s.mainPct) / 100) },
    { name: 'Final pour', start: s.mainEnd, end: s.finalEnd, target: water },
  ];
}

/** Returns a message when the schedule can't be brewed, or null when it's fine. */
export function scheduleError(recipe: Recipe): string | null {
  const { min, max } = LIMITS.stageSeconds;
  const [bloom, main, final] = stagesFor(recipe);
  for (const s of [bloom, main, final]) {
    if (s.end - s.start < min) return `${s.name} needs at least ${min} seconds`;
  }
  if (final.end > max) return 'The last pour has to end within 10 minutes';
  if (bloom.target >= main.target) return 'The bloom has to be lighter than the first pour target';
  return null;
}

/** Index of the stage at this second, or stages.length once pouring is over. */
export function stageIndexAt(stages: readonly Stage[], seconds: number): number {
  const i = stages.findIndex((s) => seconds < s.end);
  return i === -1 ? stages.length : i;
}

/** Scale reading for a steady pour across the stage. The bloom is one quick pour, so it has no pace. */
export function paceAt(stages: readonly Stage[], seconds: number): number | null {
  const i = stageIndexAt(stages, seconds);
  const stage = stages[i];
  const prev = stages[i - 1];
  if (!stage || !prev) return null;
  const t = (seconds - stage.start) / (stage.end - stage.start);
  return Math.round(prev.target + (stage.target - prev.target) * t);
}

/** The bloom goes in fast and then rests, so the jug fills to its mark early and waits there. */
export const BLOOM_POUR_SECONDS = 10;

/** Grams that should be in the brewer at this second. Drives the jug; paceAt is the number we show. */
export function gramsAt(stages: readonly Stage[], seconds: number): number {
  const i = stageIndexAt(stages, seconds);
  const stage = stages[i];
  if (!stage) return stages.at(-1)!.target;
  const prev = stages[i - 1];
  if (!prev) return stage.target * Math.min(1, seconds / BLOOM_POUR_SECONDS);
  return prev.target + ((stage.target - prev.target) * (seconds - stage.start)) / (stage.end - stage.start);
}

export interface Window {
  min: number;
  max: number;
}

/** A deeper bed drains slower, so the window moves with the dose. */
export function windowFor(dose: number, s: Settings): Window {
  const shift = Math.round((dose - 20) * s.secondsPerGram);
  const min = Math.max(30, s.windowMin + shift);
  return { min, max: Math.max(min + 10, s.windowMax + shift) };
}

export type Verdict = { kind: 'fast' | 'ok' | 'long'; by: number };

export function verdictFor(totalMs: number, w: Window): Verdict {
  const sec = Math.floor(totalMs / 1000);
  if (sec < w.min) return { kind: 'fast', by: w.min - sec };
  if (sec > w.max) return { kind: 'long', by: sec - w.max };
  return { kind: 'ok', by: 0 };
}
