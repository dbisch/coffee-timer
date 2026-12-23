import { useState } from 'react';
import { backToTimer, closeReview } from '../lib/actions';
import { fmtClock } from '../lib/format';
import { verdictFor, windowFor } from '../lib/recipe';
import { useStore } from '../lib/store';
import type { Brew } from '../lib/types';
import { NoteField, Rating, SuggestionCard, TasteTags } from '../components/Tasting';
import { TimeSheet } from '../components/TimeSheet';
import { Button, Card, CardHead, TextButton } from '../components/ui';
import { WindowMeter } from '../components/WindowMeter';

export function Review({ brew }: { brew: Brew }) {
  const settings = useStore((s) => s.settings);
  const [fixing, setFixing] = useState(false);
  const window = windowFor(brew.recipe.dose, settings);
  const verdict = verdictFor(brew.totalMs, window);
  const sec = brew.totalMs / 1000;
  const pourEnd = brew.recipe.schedule.finalEnd;

  return (
    <>
      <div className="rise pb-6 pt-1.5">
        <h1 className="display text-[35px]">Drained at {fmtClock(sec)}</h1>
        <p className="display text-[35px] text-soft">
          {verdict.kind === 'ok' ? 'Right in your window' : `${fmtClock(verdict.by)} ${verdict.kind === 'long' ? 'too long' : 'too fast'}`}
        </p>
      </div>

      <div className="grid gap-2.5">
        <Card className="rise">
          <CardHead title="How does it taste?" />
          <div className="mt-3.5">
            <TasteTags brew={brew} />
          </div>
          <div className="-mb-2 mt-1.5">
            <Rating brew={brew} />
          </div>
        </Card>

        <SuggestionCard brew={brew} window={window} onApplied={closeReview} />

        <NoteField brew={brew} className="bg-card" />

        <Card className="rise pb-2">
          <CardHead title="Drawdown" sub={`${fmtClock(Math.max(0, sec - pourEnd))} after the last pour`} />
          <div className="mt-6">
            <WindowMeter seconds={sec} window={window} from={pourEnd} />
          </div>
          <div className="mt-3 flex justify-between border-t border-line py-1">
            <TextButton onClick={backToTimer}>Still draining</TextButton>
            <TextButton onClick={() => setFixing(true)}>Fix time</TextButton>
          </div>
        </Card>

        <Button tone="field" className="bg-card!" onClick={closeReview}>
          Done, keep my recipe
        </Button>
      </div>

      {fixing && <TimeSheet brew={brew} onClose={() => setFixing(false)} />}
    </>
  );
}
