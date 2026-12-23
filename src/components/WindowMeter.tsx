import { fmtClock } from '../lib/format';
import type { Window } from '../lib/recipe';

/** Where this drawdown sits against the target window, on a scale starting at the last pour. */
export function WindowMeter({ seconds, window: w, from }: { seconds: number; window: Window; from: number }) {
  const lo = Math.min(from, w.min - 30);
  const hi = w.max + (w.min - lo);
  const pct = (s: number) => `${Math.min(100, Math.max(0, ((s - lo) / (hi - lo)) * 100))}%`;
  const inside = Math.floor(seconds) >= w.min && Math.floor(seconds) <= w.max;
  return (
    <div role="img" aria-label={`${fmtClock(seconds)}, target window ${fmtClock(w.min)} to ${fmtClock(w.max)}`}>
      <div className="relative h-3 rounded-full bg-field">
        <div className="absolute inset-y-0 rounded-full bg-s3" style={{ left: pct(w.min), width: `calc(${pct(w.max)} - ${pct(w.min)})`, opacity: inside ? 1 : 0.45 }} />
        <div className="absolute -inset-y-1.5 -ml-[3px] w-1.5 rounded-full bg-ink ring-4 ring-card" style={{ left: pct(seconds) }} />
      </div>
      <div className="relative mt-3 h-5 text-sm text-muted">
        <span className="absolute -translate-x-1/2" style={{ left: pct(w.min) }}>
          {fmtClock(w.min)}
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(w.max) }}>
          {fmtClock(w.max)}
        </span>
      </div>
    </div>
  );
}
