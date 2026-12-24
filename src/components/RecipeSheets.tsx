import { useState } from 'react';
import { setRecipe } from '../lib/actions';
import { fmtClock, fmtRatio } from '../lib/format';
import { grindBatches } from '../lib/grind';
import { DEFAULT_SCHEDULE, LIMITS, RATIO_CHIPS, scheduleError, stagesFor, waterFor } from '../lib/recipe';
import type { Recipe, Schedule } from '../lib/types';
import { Slash } from './Stripes';
import { Button, ClockField, NumberField, Segments, Sheet, Switch, TextButton } from './ui';

export function DoseSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [dose, setDose] = useState<number | null>(recipe.dose);
  const batches = dose === null ? null : grindBatches(dose);
  return (
    <Sheet title="Dose" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dose === null) return;
            setRecipe({ dose });
            close();
          }}
        >
          <NumberField label="Coffee" unit="g" value={dose} onChange={setDose} {...LIMITS.dose} />
          <p className="my-4 min-h-12 text-[15px] text-muted">
            {dose !== null && batches && (
              <>
                {waterFor(dose, recipe.ratio)} g of water at {fmtRatio(recipe.ratio)}.
                {batches.count > 1 && ` Split into ${batches.count} grinds of ${batches.each} g.`}
              </>
            )}
          </p>
          <Button type="submit" disabled={dose === null}>
            Set dose
          </Button>
        </form>
      )}
    </Sheet>
  );
}

export function RatioSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [ratio, setRatio] = useState<number | null>(recipe.ratio);
  const error = ratio === null ? null : scheduleError({ ...recipe, ratio });
  return (
    <Sheet title="Ratio" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ratio === null || error) return;
            setRecipe({ ratio });
            close();
          }}
        >
          <div className="mb-4">
            <Segments label="Ratio" options={RATIO_CHIPS.map((r) => ({ value: r, label: fmtRatio(r) }))} value={ratio} onSelect={setRatio} />
          </div>
          <NumberField label="Grams of water per gram of coffee" value={ratio} onChange={setRatio} step={0.1} {...LIMITS.ratio} />
          <p className="my-4 min-h-12 text-[15px] text-muted">
            {error ?? (ratio !== null && `${waterFor(recipe.dose, ratio)} g of water for ${recipe.dose} g of coffee.${ratio <= 15 ? ' That’s stronger than your usual range above 1:15.' : ''}`)}
          </p>
          <Button type="submit" disabled={ratio === null || !!error}>
            Set ratio
          </Button>
        </form>
      )}
    </Sheet>
  );
}

type Draft = { [K in keyof Schedule]: number | null };

export function ScheduleSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>(recipe.schedule);
  const [finalSwirl, setFinalSwirl] = useState(recipe.finalSwirl);
  const set = (key: keyof Schedule) => (v: number | null) => setDraft((d) => ({ ...d, [key]: v }));
  const complete = Object.values(draft).every((v) => v !== null);
  const next = { ...recipe, schedule: draft as Schedule };
  const error = complete ? scheduleError(next) : null;
  const targets = complete ? stagesFor(next).map((s) => s.target) : null;

  const heading = (stage: number, name: string) => (
    <h3 className="title mb-2.5 flex items-center gap-2 text-[17px]">
      <Slash stage={stage} />
      {name}
      {targets && <span className="ml-auto font-normal tracking-normal text-muted">to {targets[stage]} g</span>}
    </h3>
  );

  return (
    <Sheet title="Pours" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!complete || error) return;
            setRecipe({ schedule: draft as Schedule, finalSwirl });
            close();
          }}
        >
          {heading(0, 'Bloom')}
          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Times the dose" unit="×" step={0.5} value={draft.bloomMultiple} onChange={set('bloomMultiple')} {...LIMITS.bloomMultiple} />
            <ClockField label="First pour at" value={draft.bloomEnd} onChange={set('bloomEnd')} {...LIMITS.stageSeconds} />
          </div>
          <div className="mt-6">{heading(1, 'First pour')}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Share of water" unit="%" step={5} value={draft.mainPct} onChange={set('mainPct')} {...LIMITS.mainPct} />
            <NumberField label="Then wait" unit="s" step={5} value={draft.mainRest} onChange={set('mainRest')} {...LIMITS.restSeconds} />
          </div>
          {complete && !error && (
            <p className="mt-2 text-[15px] text-muted">
              Pour until {fmtClock(draft.mainEnd! - draft.mainRest!)}
              {draft.mainRest! > 0 ? ', then let some drain.' : ', then keep going.'}
            </p>
          )}
          <div className="mt-6">{heading(2, 'Final pour')}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <ClockField label="Starts at" value={draft.mainEnd} onChange={set('mainEnd')} {...LIMITS.stageSeconds} />
            <ClockField label="Ends at" value={draft.finalEnd} onChange={set('finalEnd')} {...LIMITS.stageSeconds} />
          </div>
          <div className="mt-3">
            <Switch label="Final swirl" on={finalSwirl} onChange={setFinalSwirl} />
          </div>
          <p role={error ? 'alert' : undefined} className="min-h-3 pb-3 text-[15px] text-warn">
            {error}
          </p>
          <Button type="submit" disabled={!complete || !!error}>
            Save pours
          </Button>
          <div className="mt-2 text-center">
            <TextButton onClick={() => setDraft(DEFAULT_SCHEDULE)}>Back to the default schedule</TextButton>
          </div>
        </form>
      )}
    </Sheet>
  );
}
