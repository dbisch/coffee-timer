import { ArrowRight, Star } from 'lucide-react';
import { loadForNextBrew, updateBrew } from '../lib/actions';
import { fmtRatio } from '../lib/format';
import { TASTES, toggleTag, type Suggestion } from '../lib/suggest';
import type { Brew } from '../lib/types';
import { Button, cx } from './ui';

export function TasteTags({ brew, tone = 'bg-card' }: { brew: Brew; tone?: string }) {
  return (
    <div role="group" aria-label="Taste" className="grid grid-cols-2 gap-2">
      {TASTES.map((t, i) => {
        const on = brew.tags.includes(t.value);
        return (
          <button
            key={t.value}
            type="button"
            aria-pressed={on}
            onClick={() => updateBrew(brew.id, { tags: toggleTag(brew.tags, t.value) })}
            className={cx('min-h-[60px] rounded-[20px] px-3 text-[16px] font-medium leading-tight', i === 0 && 'col-span-2', on ? 'bg-solid text-on-solid' : tone)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export function Rating({ brew }: { brew: Brew }) {
  return (
    <div role="group" aria-label="Rating" className="flex justify-between">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= (brew.rating ?? 0);
        return (
          <button
            key={n}
            type="button"
            aria-label={`${n} of 5`}
            aria-pressed={brew.rating === n}
            onClick={() => updateBrew(brew.id, { rating: brew.rating === n ? null : n })}
            className="grid h-14 flex-1 place-items-center"
          >
            <Star size={28} strokeWidth={1.8} className={on ? 'text-ink' : 'text-soft'} fill={on ? 'currentColor' : 'none'} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function NoteField({ brew, tone = 'bg-card' }: { brew: Brew; tone?: string }) {
  return (
    <input
      aria-label="Note"
      placeholder="Add a note"
      maxLength={200}
      autoComplete="off"
      value={brew.note}
      onChange={(e) => updateBrew(brew.id, { note: e.target.value })}
      className={cx('h-14 w-full rounded-[20px] px-4', tone)}
    />
  );
}

/** What to do differently, said once: the change itself is the headline. */
export function SuggestionCard({ suggestion: s, tone = 'bg-card' }: { suggestion: Suggestion; tone?: string }) {
  return (
    <section key={s.headline} aria-live="polite" className={cx('rise rounded-card p-[18px]', tone)}>
      <p className="text-[15px] text-muted">Next brew</p>
      <h2 className="display mt-1 text-[30px]">{s.headline}</h2>
      {s.changes.length > 0 && (
        <dl className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1">
          {s.changes.map((c) => (
            <div key={c.label} className="title flex items-center gap-2 text-xl">
              <dt className="sr-only">{c.label}</dt>
              <dd className="flex items-center gap-2">
                <span className="text-muted">{c.from}</span>
                <ArrowRight size={18} aria-label="to" />
                {c.to}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2.5 text-[15px] text-muted">{s.reason}</p>
    </section>
  );
}

export function ApplyButton({ suggestion: s, onApplied }: { suggestion: Suggestion; onApplied: () => void }) {
  return (
    <Button
      className="min-h-[72px] text-lg"
      onClick={() => {
        loadForNextBrew(s.next, `Next brew: ${s.next.grind} at ${fmtRatio(s.next.ratio)}`);
        onApplied();
      }}
    >
      {s.changes.length > 0 ? 'Apply Suggestion to Next Brew' : 'Use Same Recipe Next Brew'}
    </Button>
  );
}
