import type { AppData, Bag, Brew } from './types';
import { DEFAULT_RECIPE, waterFor } from './recipe';

export const DEFAULT_BAG: Bag = {
  id: 'bag-cubano',
  name: 'Mayorga Café Cubano',
  roast: 'dark',
  roastDate: null,
  startGrams: 907,
  adjustGrams: 0,
  isGuess: true,
};

function sample(now: number, n: number, daysAgo: number, h: number, m: number, rest: Partial<Brew>, recipe: Partial<Brew['recipe']>): Brew {
  const at = new Date(now);
  at.setDate(at.getDate() - daysAgo);
  at.setHours(h, m, 0, 0);
  const r = { ...DEFAULT_RECIPE, ...recipe };
  return {
    id: `sample-${n}`,
    at: at.getTime(),
    bagId: DEFAULT_BAG.id,
    beanName: DEFAULT_BAG.name,
    recipe: r,
    water: waterFor(r.dose, r.ratio),
    totalMs: 0,
    tags: [],
    rating: null,
    note: '',
    sample: true,
    ...rest,
  };
}

export function seedData(now: number): AppData {
  return {
    recipe: DEFAULT_RECIPE,
    bags: [DEFAULT_BAG],
    activeBagId: DEFAULT_BAG.id,
    brews: [
      sample(now, 3, 1, 7, 12, { totalMs: 246_000, tags: ['balanced'], rating: 5, note: 'Cocoa up front, no bite at the end.' }, {}),
      sample(now, 2, 3, 9, 40, { totalMs: 283_000, tags: ['strong'], rating: 3, note: 'Two grinds, shared pot. Heavy.' }, { dose: 30, ratio: 15.5 }),
      sample(now, 1, 5, 7, 5, { totalMs: 292_000, tags: ['bitter'], rating: 2, note: 'Stalled near the end. Dry finish.' }, { grind: '1.6.0' }),
    ],
    settings: { theme: 'dark', sound: true, windowMin: 210, windowMax: 270, secondsPerGram: 3 },
    demoDismissed: false,
  };
}
