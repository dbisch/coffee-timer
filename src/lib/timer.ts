import type { Clock } from './types';

/** Elapsed time always comes from wall-clock deltas, so throttled or frozen tabs can't drift. */
export function elapsedMs(clock: Clock, now: number): number {
  return clock.bankedMs + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
}

export function pauseClock(clock: Clock, now: number): Clock {
  return { bankedMs: elapsedMs(clock, now), startedAt: null };
}

export function resumeClock(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? { bankedMs: clock.bankedMs, startedAt: now } : clock;
}

/** A boundary only chimes if it was crossed just now, not while the phone was asleep. */
export function crossedBoundary(prevMs: number, nowMs: number, boundaries: readonly number[]): number {
  return boundaries.findLastIndex((sec) => {
    const at = sec * 1000;
    return prevMs < at && nowMs >= at && nowMs - at < 1500;
  });
}
