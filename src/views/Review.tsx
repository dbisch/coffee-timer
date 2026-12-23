import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { backToTimer, closeReview } from '../lib/actions';
import { fmtClock } from '../lib/format';
import { verdictFor, windowFor } from '../lib/recipe';
import { useStore } from '../lib/store';
import { suggest } from '../lib/suggest';
import type { Brew } from '../lib/types';
import { ApplyButton, NoteField, Rating, SuggestionCard, TasteTags } from '../components/Tasting';
import { TimeSheet } from '../components/TimeSheet';
import { Button, TextButton } from '../components/ui';

export function Review({ brew }: { brew: Brew }) {
  const settings = useStore((s) => s.settings);
  const [fixing, setFixing] = useState(false);
  const window = windowFor(brew.recipe.dose, settings);
  const verdict = verdictFor(brew.totalMs, window);
  const suggestion = suggest(brew, window);
  const timing = verdict.kind === 'ok' ? 'right in your window' : `${fmtClock(verdict.by)} too ${verdict.kind === 'long' ? 'long' : 'fast'}`;

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-top))] flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between">
        <button type="button" onClick={backToTimer} className="-ml-1 flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-medium">
          <ArrowLeft size={18} aria-hidden />
          Still draining
        </button>
        <TextButton onClick={closeReview}>{brew.tags.length > 0 ? 'Keep my recipe' : 'Taste later'}</TextButton>
      </header>

      <h1 className="display mt-1 text-[40px]">How does it taste?</h1>
      <p className="mt-1.5 flex items-baseline gap-3 text-[17px] text-muted">
        <span>
          Drained at {fmtClock(brew.totalMs / 1000)}, {timing}
        </span>
        <button type="button" onClick={() => setFixing(true)} className="-my-3 py-3 font-medium text-ink">
          Fix
        </button>
      </p>

      <div className="mt-5">
        <TasteTags brew={brew} />
      </div>
      <div className="my-2.5">
        <Rating brew={brew} />
        <NoteField brew={brew} />
      </div>
      {suggestion && <SuggestionCard suggestion={suggestion} />}

      <div className="pb-safe sticky bottom-0 mt-auto bg-page pt-3">
        {suggestion ? (
          <ApplyButton suggestion={suggestion} onApplied={closeReview} />
        ) : (
          <Button className="min-h-[72px] text-xl" onClick={closeReview}>
            Done
          </Button>
        )}
      </div>

      {fixing && <TimeSheet brew={brew} onClose={() => setFixing(false)} />}
    </div>
  );
}
