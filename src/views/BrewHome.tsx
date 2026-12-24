import { useState, type ReactNode } from 'react';
import { ChevronRight, Minus, Pencil, Play, Plus, Settings2 } from 'lucide-react';
import { setRecipe, startBrew } from '../lib/actions';
import { bagLevel } from '../lib/bags';
import { fmtClock, fmtNum, fmtRatio, plural } from '../lib/format';
import { grindBatches, MAX_CLICKS, MIN_CLICKS, shiftGrind, toClicks } from '../lib/grind';
import { useTween } from '../lib/hooks';
import { DOSE_CHIPS, LIMITS, RATIO_CHIPS, scheduleError, stagesFor, waterFor, type Stage } from '../lib/recipe';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import { GrindSheet } from '../components/GrindSheet';
import { DoseSheet, RatioSheet, ScheduleSheet } from '../components/RecipeSheets';
import { Logo } from '../components/Logo';
import { STAGE_COLORS } from '../components/Stripes';
import { Button, cx, RoundButton } from '../components/ui';

/** One thing to do before the water goes in: what it is, how much, and the quickest way to change it. */
function Step({ label, value, unit, onEdit, editLabel, children }: {
  label: string;
  value: string;
  unit?: string;
  onEdit: () => void;
  editLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-h-[104px] flex-1 flex-col justify-center border-b border-line">
      <h2 className="text-[17px] text-muted">{label}</h2>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onEdit} aria-label={`${value}${unit ? ` ${unit}` : ''}. ${editLabel}`} className="display min-w-0 origin-left text-left text-[54px] min-[360px]:text-[64px] min-[420px]:text-[72px]">
          {value}
          {unit && <span className="display ml-1.5 text-[0.5em] text-soft">{unit}</span>}
        </button>
        <div className="flex shrink-0 gap-2">{children}</div>
      </div>
    </section>
  );
}

function DoseButton({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} className={cx('title grid size-[52px] place-items-center rounded-full text-[17px]', on ? 'bg-solid text-on-solid' : 'bg-card')}>
      {children}
    </button>
  );
}

/** Solid while pouring, faded while waiting. */
function barMask(s: Stage): string {
  const stop = `${((s.pourEnd - s.start) / (s.end - s.start)) * 100}%`;
  return `linear-gradient(90deg, #000 ${stop}, #0005 ${stop})`;
}

type SheetName = 'grind' | 'dose' | 'ratio' | 'schedule';

export function BrewHome({ onOpenBeans, onOpenSetup }: { onOpenBeans: () => void; onOpenSetup: () => void }) {
  const recipe = useStore((s) => s.recipe);
  const brews = useStore((s) => s.brews);
  const bag = useStore((s) => s.bags.find((b) => b.id === s.activeBagId) ?? null);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const closeSheet = () => setSheet(null);

  const water = useTween(waterFor(recipe.dose, recipe.ratio));
  const level = bag && bagLevel(bag, brews);
  const short = level !== null && level.grams < recipe.dose;
  const beansLine = !level ? 'Add a bag to track it' : short ? `Only ${fmtNum(level.grams)} g left` : `${plural(level.cups, 'cup')} left`;

  const batches = grindBatches(recipe.dose);
  const last = brews.find((b) => !b.sample && b.bagId === bag?.id);
  const clicks = toClicks(recipe.grind);
  const moved = last ? clicks - toClicks(last.recipe.grind) : 0;
  const movedText = moved === 0 ? '' : `, ${plural(Math.abs(moved), 'click')} ${moved > 0 ? 'coarser' : 'finer'}`;

  // Steps land on halves, and stay above 1:15. Lower ratios are still there under Custom.
  const lower = Math.ceil(recipe.ratio * 2 - 1) / 2;
  const higher = Math.floor(recipe.ratio * 2 + 1) / 2;
  const canUse = (ratio: number) => ratio >= RATIO_CHIPS[0]! && ratio <= LIMITS.ratio.max && !scheduleError({ ...recipe, ratio });
  const stages = stagesFor(recipe);

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-top)-var(--nav))] flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between gap-3">
        <Logo className="h-[34px] w-7 shrink-0" />
        <button type="button" onClick={onOpenBeans} className="min-h-12 min-w-0 flex-1 text-left">
          <span className="title flex items-center gap-1 text-[17px]">
            <span className="truncate">{bag?.name ?? 'No beans yet'}</span>
            <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
          </span>
          <span className={cx('block text-[15px]', level?.low || short ? 'text-warn' : 'text-muted')}>{beansLine}</span>
        </button>
        <RoundButton icon={Settings2} label="Setup" onClick={onOpenSetup} />
      </header>

      <Step label="Weigh" value={fmtNum(recipe.dose)} unit="g" editLabel="Set an exact dose" onEdit={() => setSheet('dose')}>
        {DOSE_CHIPS.map((d) => (
          <DoseButton key={d} label={`${d} g`} on={recipe.dose === d} onClick={() => setRecipe({ dose: d })}>
            {d}
          </DoseButton>
        ))}
        <DoseButton label="Custom dose" on={!DOSE_CHIPS.includes(recipe.dose)} onClick={() => setSheet('dose')}>
          <Pencil size={19} aria-hidden />
        </DoseButton>
      </Step>

      <Step
        label={batches.count > 1 ? `Split into ${batches.count} grinds of ${fmtNum(batches.each)} g${movedText}` : `Grind${movedText}`}
        value={recipe.grind}
        editLabel="Set the grind"
        onEdit={() => setSheet('grind')}
      >
        <RoundButton icon={Minus} label="1 click finer" size={52} disabled={clicks <= MIN_CLICKS} onClick={() => setRecipe({ grind: shiftGrind(recipe.grind, -1) })} />
        <RoundButton icon={Plus} label="1 click coarser" size={52} disabled={clicks >= MAX_CLICKS} onClick={() => setRecipe({ grind: shiftGrind(recipe.grind, 1) })} />
      </Step>

      <Step label={`Pour, at ${fmtRatio(recipe.ratio)}`} value={String(Math.round(water))} unit="g" editLabel="Set the ratio" onEdit={() => setSheet('ratio')}>
        <RoundButton icon={Minus} label={`Less water, ${fmtRatio(lower)}`} size={52} disabled={!canUse(lower)} onClick={() => setRecipe({ ratio: lower })} />
        <RoundButton icon={Plus} label={`More water, ${fmtRatio(higher)}`} size={52} disabled={!canUse(higher)} onClick={() => setRecipe({ ratio: higher })} />
      </Step>

      <button type="button" onClick={() => setSheet('schedule')} aria-label="Edit pours" className="shrink-0 pb-4 pt-3.5 text-left active:scale-[0.99]!">
        <span className="mb-3 flex justify-between text-[17px]">
          <span className="text-muted">Three pours, done at {fmtClock(recipe.schedule.finalEnd)}{recipe.finalSwirl && ', then swirl'}</span>
          <span className="font-medium">Edit</span>
        </span>
        <span className="flex gap-1.5">
          {stages.map((s, i) => (
            <span key={s.name} className="min-w-[84px] basis-0 min-[370px]:min-w-[106px]" style={{ flexGrow: s.end - s.start }}>
              <span className="mx-1 block h-3 -skew-x-[30deg] rounded-[4px]" style={{ background: STAGE_COLORS[i], maskImage: barMask(s) }} />
              <span className="mt-2 block text-[13px] min-[370px]:whitespace-nowrap min-[420px]:text-[15px]">
                <span className="font-medium">{s.target} g</span>
                <span className="text-muted"> from {fmtClock(s.start)}</span>
              </span>
            </span>
          ))}
        </span>
      </button>

      <div className="sticky bottom-(--nav) z-10 shrink-0 bg-page pb-3">
        <Button
          icon={Play}
          className="min-h-[72px] text-xl"
          onClick={() => {
            unlockAudio();
            startBrew();
          }}
        >
          Start brew
        </Button>
      </div>

      {sheet === 'grind' && <GrindSheet value={recipe.grind} onClose={closeSheet} />}
      {sheet === 'dose' && <DoseSheet recipe={recipe} onClose={closeSheet} />}
      {sheet === 'ratio' && <RatioSheet recipe={recipe} onClose={closeSheet} />}
      {sheet === 'schedule' && <ScheduleSheet recipe={recipe} onClose={closeSheet} />}
    </div>
  );
}
