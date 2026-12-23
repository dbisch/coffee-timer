import type { Recipe, TasteTag } from './types';
import { shiftGrind, toClicks } from './grind';
import { fmtClock, fmtRatio, plural } from './format';
import { verdictFor, type Window } from './recipe';

export const TASTES: { value: TasteTag; label: string; short: string }[] = [
  { value: 'balanced', label: 'Balanced', short: 'Balanced' },
  { value: 'bitter', label: 'Bitter / Dry / Chalky', short: 'Bitter' },
  { value: 'sour', label: 'Sour / Thin', short: 'Sour' },
  { value: 'watery', label: 'Watery', short: 'Watery' },
  { value: 'strong', label: 'Too Strong', short: 'Too strong' },
];

/** Balanced stands alone, and a cup can't be both watery and too strong. */
export function toggleTag(tags: readonly TasteTag[], tag: TasteTag): TasteTag[] {
  if (tags.includes(tag)) return tags.filter((t) => t !== tag);
  if (tag === 'balanced') return ['balanced'];
  const clash: Partial<Record<TasteTag, TasteTag>> = { watery: 'strong', strong: 'watery' };
  return [...tags.filter((t) => t !== 'balanced' && t !== clash[tag]), tag];
}

export interface Change {
  label: string;
  from: string;
  to: string;
}

export interface Suggestion {
  headline: string;
  reason: string;
  changes: Change[];
  next: Recipe;
}

/** The usual C3 ESP range for dark roast in a Chemex is 1.6 to 1.7. */
const FINE_EDGE = toClicks('1.6.0');
const COARSE_EDGE = toClicks('1.7.2');
const RATIO_FLOOR = 15.5;
const RATIO_CEILING = 17.5;
const RATIO_STEP = 0.5;
const SLOWER_BY = 10;
const LATEST_FINAL_POUR = 200;
const VERY_LONG = 45;

interface Plan {
  clicks?: number;
  ratio?: number;
  slower?: boolean;
  reason: string;
}

/** Returns null when there is nothing to go on: on time and not tasted yet. */
export function suggest(brew: { recipe: Recipe; totalMs: number; tags: readonly TasteTag[] }, window: Window): Suggestion | null {
  const { recipe } = brew;
  const verdict = verdictFor(brew.totalMs, window);
  const plan = planFor(recipe, new Set(brew.tags), verdict.kind, verdict.by);
  return plan && build(recipe, plan, brew.tags.includes('balanced'));
}

function planFor(recipe: Recipe, tags: ReadonlySet<TasteTag>, time: 'fast' | 'ok' | 'long', by: number): Plan | null {
  const at = toClicks(recipe.grind);
  const [balanced, bitter, sour, watery, strong] = (['balanced', 'bitter', 'sour', 'watery', 'strong'] as const).map((t) =>
    tags.has(t),
  );

  // Swirling packs fines against the paper, so with a swirl in play only move the grind a little.
  const coarser = (wanted: number) => {
    const clicks = recipe.finalSwirl ? 1 : wanted;
    return at < COARSE_EDGE ? Math.min(clicks, COARSE_EDGE - at) : 1;
  };
  const moreWater = recipe.ratio < RATIO_CEILING ? RATIO_STEP : 0;
  const lessWater = recipe.ratio > RATIO_FLOOR ? -RATIO_STEP : 0;
  const canSlow = recipe.schedule.finalEnd + 2 * SLOWER_BY <= LATEST_FINAL_POUR;

  if (balanced) {
    return {
      reason:
        time === 'ok'
          ? 'Good cup, on time. Change nothing.'
          : 'It drained outside your window but tasted right. Taste wins, so change nothing.',
    };
  }

  if (bitter && sour) {
    return {
      reason: 'Bitter and sour together usually means water found a shortcut through the bed. Hold the grind and pour in slow, even circles.',
    };
  }

  if (bitter) {
    const ratio = strong ? moreWater : watery ? lessWater : 0;
    if (time === 'fast') {
      return {
        ratio: ratio || moreWater,
        reason: 'It already drained fast, so the grind isn’t too fine. A little more water softens the bite.',
      };
    }
    if (at >= COARSE_EDGE && time === 'ok' && !watery && moreWater) {
      return { ratio: moreWater, reason: 'You’re already at the coarse end for this roast. Add a little water instead of opening the grind further.' };
    }
    return {
      clicks: coarser(time === 'long' ? 2 : 1),
      ratio,
      reason:
        time === 'long'
          ? 'Bitter and slow both point to a grind that’s too fine for a dark roast.'
          : 'Dark roast gives up bitterness quickly. A touch coarser pulls less of it.',
    };
  }

  if (sour) {
    if (time === 'long') {
      return { reason: 'Slow and sour isn’t a grind problem. Hold the grind, use hotter water and keep your circles even.' };
    }
    if (strong && moreWater) {
      return { ratio: moreWater, reason: 'Sour and strong means the water ran out before the coffee did. More water evens it out.' };
    }
    if (at <= FINE_EDGE && canSlow) {
      return { slower: true, reason: 'You’re already at the fine end. Pour slower to keep water on the grounds longer.' };
    }
    return {
      clicks: -1,
      reason:
        time === 'fast'
          ? 'Water ran through too quickly to pull the sweetness. Go a touch finer and don’t rush the pours.'
          : 'It needs a little more extraction. One click finer is enough.',
    };
  }

  if (watery) {
    if (time === 'fast') return { clicks: -1, reason: 'It drained too fast to build any body. Go a touch finer before you cut water.' };
    if (lessWater) return { ratio: lessWater, reason: 'Timing was fine, so the grind stays. Use a little less water.' };
    if (time === 'long') return { reason: 'Slow but weak means water ran down the sides. Hold the grind and keep the pour off the paper.' };
    return { clicks: -1, reason: 'You’re already at your lowest ratio, so go a touch finer for more body.' };
  }

  if (strong) {
    if (moreWater) {
      return {
        ratio: moreWater,
        clicks: time === 'long' ? coarser(1) : 0,
        reason: time === 'long' ? 'It ran slow and came out heavy. Open the grind a touch and add a little water.' : 'Same extraction, just diluted a little.',
      };
    }
    return { clicks: coarser(1), reason: 'The ratio is already high, so open the grind a touch instead.' };
  }

  if (time === 'long') {
    return {
      clicks: coarser(by > VERY_LONG ? 2 : 1),
      reason: `It ran ${fmtClock(by)} past your window. A coarser grind drains faster.`,
    };
  }
  if (time === 'fast') {
    return at <= FINE_EDGE && canSlow
      ? { slower: true, reason: `It finished ${fmtClock(by)} early at your finest usual grind. Pour slower instead.` }
      : { clicks: -1, reason: `It finished ${fmtClock(by)} early. A finer grind slows it down.` };
  }
  return null;
}

function build(recipe: Recipe, plan: Plan, balanced: boolean): Suggestion {
  const { clicks = 0, ratio = 0, slower = false, reason } = plan;
  const next: Recipe = {
    ...recipe,
    grind: shiftGrind(recipe.grind, clicks),
    ratio: Math.round((recipe.ratio + ratio) * 10) / 10,
    finalSwirl: balanced ? recipe.finalSwirl : false,
    schedule: slower
      ? { ...recipe.schedule, mainEnd: recipe.schedule.mainEnd + SLOWER_BY, finalEnd: recipe.schedule.finalEnd + 2 * SLOWER_BY }
      : recipe.schedule,
  };

  const headlines: string[] = [];
  const changes: Change[] = [];
  if (next.grind !== recipe.grind) {
    headlines.push(`${plural(Math.abs(clicks), 'click')} ${clicks > 0 ? 'coarser' : 'finer'}`);
    changes.push({ label: 'Grind', from: recipe.grind, to: next.grind });
  }
  if (next.ratio !== recipe.ratio) {
    headlines.push(ratio > 0 ? 'a little more water' : 'a little less water');
    changes.push({ label: 'Ratio', from: fmtRatio(recipe.ratio), to: fmtRatio(next.ratio) });
  }
  if (slower) {
    headlines.push('pour slower');
    changes.push({ label: 'Last pour ends', from: fmtClock(recipe.schedule.finalEnd), to: fmtClock(next.schedule.finalEnd) });
  }
  if (next.finalSwirl !== recipe.finalSwirl) {
    headlines.push('skip the swirl');
    changes.push({ label: 'Final swirl', from: 'On', to: 'Off' });
  }

  const text = headlines.join(', ') || (balanced ? 'Keep this recipe' : 'Hold the grind, pour evenly');
  return { headline: text[0]!.toUpperCase() + text.slice(1), reason, changes, next };
}

/** One short line for the home screen: how the next brew differs from the last one. */
export function compareToLast(next: Recipe, last: Recipe): string {
  const clicks = toClicks(next.grind) - toClicks(last.grind);
  if (clicks !== 0) return `${plural(Math.abs(clicks), 'click')} ${clicks > 0 ? 'coarser' : 'finer'}`;
  if (next.ratio !== last.ratio) return next.ratio > last.ratio ? 'a little more water' : 'a little less water';
  if (next.dose !== last.dose) return next.dose > last.dose ? 'a bigger brew' : 'a smaller brew';
  if (next.schedule.finalEnd !== last.schedule.finalEnd) return next.schedule.finalEnd > last.schedule.finalEnd ? 'a slower pour' : 'a quicker pour';
  return 'same as last time';
}
