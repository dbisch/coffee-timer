import { useEffect, useRef, useState } from 'react';
import type { Clock } from './types';
import { crossedBoundary, elapsedMs } from './timer';
import { chime, resumeAudio, unlockAudio } from './sound';

/** Current time, refreshed on an interval and the moment the app comes back to the foreground. */
export function useNow(intervalMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = intervalMs === null ? undefined : setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [intervalMs]);
  return now;
}

export function useElapsed(clock: Clock): number {
  const now = useNow(clock.startedAt === null ? null : 100);
  return elapsedMs(clock, now);
}

export interface Cue {
  /** Seconds */
  at: number;
  sound: number;
}

/** Cues have to be in time order. */
export function useStageChimes(ms: number, cues: readonly Cue[], enabled: boolean): void {
  const prev = useRef(ms);
  useEffect(() => {
    const cue = cues[crossedBoundary(prev.current, ms, cues.map((c) => c.at))];
    prev.current = ms;
    if (cue && enabled) chime(cue.sound);
  });
  // After a reload or an interruption, any tap is enough to bring sound back.
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener('pointerdown', unlockAudio);
    document.addEventListener('visibilitychange', resumeAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('visibilitychange', resumeAudio);
    };
  }, [enabled]);
}

export type WakeState = 'on' | 'off' | 'unavailable';

/** Holds the screen awake while active. The OS drops the lock in the background, so it's re-requested on return. */
export function useWakeLock(active: boolean): WakeState {
  const [state, setState] = useState<WakeState>('off');
  useEffect(() => {
    if (!active) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const acquire = async () => {
      if (done || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (done) return void got.release();
        lock = got;
        got.addEventListener('release', () => !done && setState('off'));
        setState('on');
      } catch {
        // Not supported, or refused (for example in Low Power Mode).
        if (!done) setState('unavailable');
      }
    };
    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release().catch(() => {});
      setState('off');
    };
  }, [active]);
  return state;
}

/** Glides a displayed number to its new value. Jumps straight there with reduced motion. */
export function useTween(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 320));
      from.current = start + (value - start) * (1 - (1 - p) ** 3);
      setShown(from.current);
      if (p < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}
