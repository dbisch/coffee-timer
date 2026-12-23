import type { AppData, Bag, Brew, Recipe, Settings } from './types';
import { getState, setState } from './store';
import { elapsedMs, pauseClock, resumeClock } from './timer';
import { waterFor } from './recipe';
import { showToast } from './toast';

const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function setRecipe(patch: Partial<Recipe>): void {
  setState((s) => ({ ...s, recipe: { ...s.recipe, ...patch } }));
}

export function setSettings(patch: Partial<Settings>): void {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function startBrew(): void {
  setState((s) => ({
    ...s,
    timer: { phase: 'active', clock: { bankedMs: 0, startedAt: Date.now() }, recipe: s.recipe, bagId: s.activeBagId },
  }));
}

export function togglePause(): void {
  const now = Date.now();
  setState((s) => {
    if (s.timer.phase !== 'active') return s;
    const { clock } = s.timer;
    return { ...s, timer: { ...s.timer, clock: clock.startedAt === null ? resumeClock(clock, now) : pauseClock(clock, now) } };
  });
}

/** Undo restores the original start time, so a mis-tap costs nothing. */
export function resetBrew(): void {
  const { timer } = getState();
  if (timer.phase !== 'active') return;
  setState((s) => ({ ...s, timer: { phase: 'idle' } }));
  showToast('Brew reset', { label: 'Undo', run: () => setState((s) => (s.timer.phase === 'idle' ? { ...s, timer } : s)) });
}

/** Logs the brew right away. Tasting details are filled in afterwards. */
export function completeDrawdown(): void {
  const now = Date.now();
  setState((s) => {
    if (s.timer.phase !== 'active') return s;
    const { clock, recipe, bagId } = s.timer;
    const brew: Brew = {
      id: newId(),
      at: now,
      bagId,
      beanName: s.bags.find((b) => b.id === bagId)?.name ?? 'No bag',
      recipe,
      water: waterFor(recipe.dose, recipe.ratio),
      totalMs: Math.max(1000, elapsedMs(clock, now)),
      tags: [],
      rating: null,
      note: '',
      sample: false,
    };
    return { ...s, brews: [brew, ...s.brews], timer: { phase: 'review', clock, brewId: brew.id } };
  });
}

/** "Still draining": take the log entry back and carry on as if the button was never tapped. */
export function backToTimer(): void {
  setState((s) => {
    if (s.timer.phase !== 'review') return s;
    const { clock, brewId } = s.timer;
    const brew = s.brews.find((b) => b.id === brewId);
    if (!brew) return { ...s, timer: { phase: 'idle' } };
    return {
      ...s,
      brews: s.brews.filter((b) => b.id !== brewId),
      timer: { phase: 'active', clock, recipe: brew.recipe, bagId: brew.bagId },
    };
  });
}

export function closeReview(): void {
  setState((s) => (s.timer.phase === 'review' ? { ...s, timer: { phase: 'idle' } } : s));
}

export function loadForNextBrew(recipe: Recipe, message: string): void {
  const before = getState().recipe;
  setState((s) => ({ ...s, recipe }));
  showToast(message, { label: 'Undo', run: () => setRecipe(before) });
}

export function updateBrew(id: string, patch: Partial<Pick<Brew, 'tags' | 'rating' | 'note' | 'totalMs'>>): void {
  setState((s) => ({ ...s, brews: s.brews.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
}

export function deleteBrew(id: string): void {
  const brew = getState().brews.find((b) => b.id === id);
  if (!brew) return;
  setState((s) => ({
    ...s,
    brews: s.brews.filter((b) => b.id !== id),
    timer: s.timer.phase === 'review' && s.timer.brewId === id ? { phase: 'idle' } : s.timer,
  }));
  showToast('Brew deleted', {
    label: 'Undo',
    run: () => setState((s) => ({ ...s, brews: [...s.brews, brew].sort((a, b) => b.at - a.at) })),
  });
}

export function clearSamples(): void {
  setState((s) => ({ ...s, brews: s.brews.filter((b) => !b.sample), demoDismissed: true }));
}

export function dismissDemo(): void {
  setState((s) => ({ ...s, demoDismissed: true }));
}

export function saveBag(bag: Omit<Bag, 'id'>, id: string | null): void {
  setState((s) => {
    if (id) return { ...s, bags: s.bags.map((b) => (b.id === id ? { ...bag, id } : b)) };
    const added = { ...bag, id: newId() };
    return { ...s, bags: [added, ...s.bags], activeBagId: added.id };
  });
}

export function setActiveBag(id: string): void {
  setState((s) => ({ ...s, activeBagId: id }));
}

export function deleteBag(id: string): void {
  const { bags, activeBagId } = getState();
  const bag = bags.find((b) => b.id === id);
  if (!bag) return;
  setState((s) => {
    const rest = s.bags.filter((b) => b.id !== id);
    return { ...s, bags: rest, activeBagId: s.activeBagId === id ? (rest[0]?.id ?? null) : s.activeBagId };
  });
  showToast('Bag deleted', { label: 'Undo', run: () => setState((s) => ({ ...s, bags: [...s.bags, bag], activeBagId })) });
}

export function replaceData(data: AppData): void {
  setState(() => ({ ...data, timer: { phase: 'idle' } }));
}
