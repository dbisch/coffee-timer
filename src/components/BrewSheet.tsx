import { useState } from 'react';
import { deleteBrew, loadForNextBrew } from '../lib/actions';
import { fmtClock, fmtDay, fmtNum, fmtRatio, fmtTime } from '../lib/format';
import { windowFor } from '../lib/recipe';
import { useStore } from '../lib/store';
import type { Brew } from '../lib/types';
import { suggest } from '../lib/suggest';
import { ApplyButton, NoteField, Rating, SuggestionCard, TasteTags } from './Tasting';
import { TimeSheet } from './TimeSheet';
import { Button, Sheet, TextButton } from './ui';
import { WindowMeter } from './WindowMeter';

export function BrewSheet({ brew, isLatest, onClose }: { brew: Brew; isLatest: boolean; onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const [fixing, setFixing] = useState(false);
  const { recipe } = brew;
  const window = windowFor(recipe.dose, settings);
  const suggestion = isLatest ? suggest(brew, window) : null;
  const facts = [
    ['Coffee', `${fmtNum(recipe.dose)} g`],
    ['Water', `${brew.water} g`],
    ['Ratio', fmtRatio(recipe.ratio)],
    ['Grind', recipe.grind],
    ['Last pour', fmtClock(recipe.schedule.finalEnd)],
    ['Swirl', recipe.finalSwirl ? 'Yes' : 'No'],
  ];
  return (
    <Sheet title={fmtDay(brew.at, Date.now())} onClose={onClose}>
      {(close) => (
        <>
          <p className="text-[15px] text-muted">
            {fmtTime(brew.at)}, {brew.beanName}
            {brew.sample && ' (sample)'}
          </p>
          <div className="mt-5 flex items-end justify-between">
            <p className="display text-[60px]">{fmtClock(brew.totalMs / 1000)}</p>
            <TextButton onClick={() => setFixing(true)}>Fix time</TextButton>
          </div>
          <div className="mt-5">
            <WindowMeter seconds={brew.totalMs / 1000} window={window} from={recipe.schedule.finalEnd} />
          </div>
          <dl className="my-5 grid grid-cols-3 gap-x-2 gap-y-4 border-y border-line py-4">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <TasteTags brew={brew} tone="bg-field" />
          <div className="mb-4 mt-3 grid gap-2">
            <Rating brew={brew} />
            <NoteField brew={brew} tone="bg-field" />
          </div>
          {suggestion && (
            <div className="grid gap-2.5">
              <SuggestionCard suggestion={suggestion} tone="bg-field" />
              <ApplyButton suggestion={suggestion} onApplied={close} />
            </div>
          )}
          <Button
            tone="field"
            className="mt-2.5"
            onClick={() => {
              loadForNextBrew(recipe, `Next brew: ${recipe.grind} at ${fmtRatio(recipe.ratio)}`);
              close();
            }}
          >
            Brew this again
          </Button>
          <div className="mt-2 text-center">
            <TextButton
              danger
              onClick={() => {
                // Close first: once the brew is gone this sheet unmounts, and Undo would bring it back open.
                onClose();
                deleteBrew(brew.id);
              }}
            >
              Delete, put {fmtNum(recipe.dose)} g back
            </TextButton>
          </div>
          {fixing && <TimeSheet brew={brew} onClose={() => setFixing(false)} />}
        </>
      )}
    </Sheet>
  );
}
