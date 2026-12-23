import { ArrowRight, Star } from 'lucide-react';
import { loadForNextBrew, updateBrew } from '../lib/actions';
import { fmtRatio } from '../lib/format';
import { suggest, TASTES, toggleTag, type Suggestion } from '../lib/suggest';
import type { Window } from '../lib/recipe';
import type { Brew } from '../lib/types';
import { Button, cx } from './ui';

export function TasteTags({ brew }: { brew: Brew }) {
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
            className={cx(
              'min-h-14 rounded-[18px] px-3 text-[15px] font-medium leading-tight',
              i === 0 && 'col-span-2',
              on ? 'bg-solid text-on-solid' : 'bg-field',
            )}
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
            <Star size={30} strokeWidth={1.8} className={on ? 'text-ink' : 'text-soft'} fill={on ? 'currentColor' : 'none'} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function NoteField({ brew, className = 'bg-field' }: { brew: Brew; className?: string }) {
  return (
    <input
      aria-label="Note"
      placeholder="Add a note"
      maxLength={200}
      autoComplete="off"
      value={brew.note}
      onChange={(e) => updateBrew(brew.id, { note: e.target.value })}
      className={cx('h-14 w-full rounded-[18px] px-4', className)}
    />
  );
}

function appliedMessage(s: Suggestion): string {
  return `Next brew: ${s.next.grind} at ${fmtRatio(s.next.ratio)}`;
}

export function SuggestionCard({ brew, window, onApplied }: { brew: Brew; window: Window; onApplied: () => void }) {
  const s = suggest(brew, window);
  if (!s) return null;
  return (
    <section key={s.headline} aria-live="polite" className="rise rounded-card bg-solid p-[18px] text-on-solid">
      <h2 className="display text-[27px]">{s.headline}</h2>
      <p className="mt-2 text-[15px] text-on-solid-muted">{s.reason}</p>
      {s.changes.length > 0 && (
        <dl className="mt-4 grid gap-2">
          {s.changes.map((c) => (
            <div key={c.label} className="flex min-h-14 items-center rounded-[18px] bg-solid-field px-4">
              <dt className="text-[15px]">{c.label}</dt>
              <dd className="title ml-auto flex items-center gap-2 text-xl">
                <span className="opacity-60">{c.from}</span>
                <ArrowRight size={18} aria-label="to" />
                {c.to}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <Button
        tone="invert"
        className="mt-4"
        onClick={() => {
          loadForNextBrew(s.next, appliedMessage(s));
          onApplied();
        }}
      >
        {s.changes.length > 0 ? 'Apply Suggestion to Next Brew' : 'Use Same Recipe Next Brew'}
      </Button>
    </section>
  );
}
