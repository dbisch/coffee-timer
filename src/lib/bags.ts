import type { Bag, Brew, RoastLevel } from './types';

export const CUP_GRAMS = 20;
export const LOW_CUPS = 5;

export const ROASTS: { value: RoastLevel; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'medium-dark', label: 'Med-dark' },
  { value: 'dark', label: 'Dark' },
];

export function usedGrams(bagId: string, brews: readonly Brew[]): number {
  return brews.reduce((sum, b) => (b.bagId === bagId ? sum + b.recipe.dose : sum), 0);
}

export interface BagLevel {
  grams: number;
  cups: number;
  /** 0 to 1 */
  fraction: number;
  low: boolean;
}

/** Derived from the log, so deleting or undoing a brew puts its coffee back by itself. */
export function bagLevel(bag: Bag, brews: readonly Brew[]): BagLevel {
  const left = bag.startGrams + bag.adjustGrams - usedGrams(bag.id, brews);
  const grams = Math.max(0, Math.round(left * 10) / 10);
  const cups = Math.floor(grams / CUP_GRAMS);
  return { grams, cups, fraction: Math.min(1, grams / bag.startGrams), low: cups < LOW_CUPS };
}
