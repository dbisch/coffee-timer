import { useState, type ReactNode } from 'react';
import { Bean, ChevronRight, Droplet, Play, Settings2, type LucideIcon } from 'lucide-react';
import { setRecipe, startBrew } from '../lib/actions';
import { bagLevel } from '../lib/bags';
import { fmtClock, fmtNum, fmtRatio, plural } from '../lib/format';
import { grindBatches } from '../lib/grind';
import { useNow, useTween } from '../lib/hooks';
import { DOSE_CHIPS, RATIO_CHIPS, stagesFor, waterFor } from '../lib/recipe';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import { compareToLast } from '../lib/suggest';
import { GrindSheet } from '../components/GrindSheet';
import { DoseSheet, RatioSheet, ScheduleSheet } from '../components/RecipeSheets';
import { Slash } from '../components/Stripes';
import { Button, Card, CardHead, cx, Segments, Switch, TextButton } from '../components/ui';

function greeting(now: number): string {
  const h = new Date(now).getHours();
  if (h >= 4 && h < 12) return 'Good morning';
  return h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
}

function Tile({ icon: Icon, name, value, pill, solid, bar, warn, onClick }: {
  icon: LucideIcon;
  name: string;
  value: ReactNode;
  pill?: string;
  solid?: boolean;
  bar?: number;
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('relative flex h-[108px] min-w-0 flex-col justify-between overflow-hidden rounded-card p-3 pb-3.5 text-left', solid ? 'bg-solid text-on-solid' : 'bg-card')}
    >
      <span className="flex items-center justify-between">
        <span className={cx('grid size-[38px] shrink-0 max-[399px]:size-[34px] place-items-center rounded-full', solid ? 'bg-solid-field' : 'bg-field')}>
          <Icon size={19} aria-hidden />
        </span>
        {pill && <span className={cx('rounded-full px-2 py-2 text-sm max-[399px]:px-1.5 max-[399px]:text-[13px] max-[359px]:hidden font-medium leading-none', solid ? 'bg-solid-field' : 'bg-field')}>{pill}</span>}
      </span>
      <span className="block truncate pl-0.5 text-[17px] font-medium leading-tight">
        {pill !== name && <span className="sr-only">{name}: </span>}
        {value}
      </span>
      {bar !== undefined && (
        <span aria-hidden className={cx('absolute bottom-0 left-0 h-[5px]', warn ? 'bg-s2' : 'bg-s1')} style={{ width: `${bar * 100}%` }} />
      )}
    </button>
  );
}

type SheetName = 'grind' | 'dose' | 'ratio' | 'schedule';

export function BrewHome({ onOpenBeans, onOpenBrew }: { onOpenBeans: () => void; onOpenBrew: (id: string) => void }) {
  const recipe = useStore((s) => s.recipe);
  const brews = useStore((s) => s.brews);
  const bag = useStore((s) => s.bags.find((b) => b.id === s.activeBagId) ?? null);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const now = useNow(60_000);

  const water = useTween(waterFor(recipe.dose, recipe.ratio));
  const batches = grindBatches(recipe.dose);
  const level = bag && bagLevel(bag, brews);
  const last = brews.find((b) => !b.sample && b.bagId === bag?.id);
  const closeSheet = () => setSheet(null);

  return (
    <>
      <div className="rise pb-6 pt-1.5">
        <h1 className="display text-[35px]">{greeting(now)}</h1>
        <p className="display truncate pb-1 text-[35px] text-soft">{bag?.name ?? 'No beans yet'}</p>
        {last ? (
          <button type="button" onClick={() => onOpenBrew(last.id)} className="display -mb-2 -mt-1.5 flex min-h-11 items-center gap-1 text-left text-[35px] text-soft">
            <span className="first-letter:uppercase">{compareToLast(recipe, last.recipe)}</span>
            <ChevronRight size={26} strokeWidth={2.4} className="mt-1 shrink-0" aria-label="See last brew" />
          </button>
        ) : (
          <p className="display -mt-1 text-[35px] text-soft">Ready for brew one</p>
        )}
      </div>

      <div className="rise grid grid-cols-3 gap-2" style={{ animationDelay: '40ms' }}>
        <Tile solid icon={Settings2} name="Grind" pill="Grind" value={recipe.grind} onClick={() => setSheet('grind')} />
        <Tile icon={Droplet} name="Water" value={`${Math.round(water)} g`} pill={fmtRatio(recipe.ratio)} onClick={() => setSheet('ratio')} />
        {level ? (
          <Tile icon={Bean} name="Beans left" value={level.grams > 0 ? plural(level.cups, 'cup') : 'Empty'} bar={level.fraction} warn={level.low} onClick={onOpenBeans} />
        ) : (
          <Tile icon={Bean} name="Beans" value="Add beans" onClick={onOpenBeans} />
        )}
      </div>

      <Card className="rise mt-2.5">
        <CardHead title="Recipe" sub={`${fmtNum(recipe.dose)} g coffee, ${Math.round(water)} g water`} />
        <div className="mt-3.5 grid gap-2">
          <Segments
            label="Dose"
            options={[
              ...DOSE_CHIPS.map((d) => ({ value: String(d), label: `${d} g` })),
              { value: 'custom', label: DOSE_CHIPS.includes(recipe.dose) ? 'Custom' : `${fmtNum(recipe.dose)} g` },
            ]}
            value={DOSE_CHIPS.includes(recipe.dose) ? String(recipe.dose) : 'custom'}
            onSelect={(v) => (v === 'custom' ? setSheet('dose') : setRecipe({ dose: Number(v) }))}
          />
          <Segments
            label="Ratio"
            options={[
              ...RATIO_CHIPS.map((r) => ({ value: String(r), label: fmtRatio(r) })),
              { value: 'custom', label: RATIO_CHIPS.includes(recipe.ratio) ? 'Custom' : fmtRatio(recipe.ratio) },
            ]}
            value={RATIO_CHIPS.includes(recipe.ratio) ? String(recipe.ratio) : 'custom'}
            onSelect={(v) => (v === 'custom' ? setSheet('ratio') : setRecipe({ ratio: Number(v) }))}
          />
        </div>
        {batches.count > 1 && (
          <p className="rise mt-3.5 flex gap-2.5 text-[15px]">
            <span aria-hidden className="mt-[7px] size-2 shrink-0 rounded-full bg-s2" />
            Split into {batches.count} grinds of {fmtNum(batches.each)} g
          </p>
        )}
        {level && level.grams < recipe.dose && (
          <p className="mt-3 text-[15px] text-warn">Only {fmtNum(level.grams)} g left in this bag.</p>
        )}
      </Card>

      <Card className="rise mt-2.5 pb-1.5">
        <CardHead title="Pours" sub={`Done pouring at ${fmtClock(recipe.schedule.finalEnd)}`} action={<TextButton onClick={() => setSheet('schedule')}>Edit</TextButton>} />
        <ol className="mt-2">
          {stagesFor(recipe).map((s, i) => (
            <li key={s.name} className="flex min-h-14 items-center gap-3 border-b border-line">
              <Slash stage={i} />
              <span className="min-w-0 flex-1">{s.name}</span>
              <span className="text-[15px] text-muted">
                {fmtClock(s.start)}–{fmtClock(s.end)}
              </span>
              <span className="w-[68px] text-right font-medium">{s.target} g</span>
            </li>
          ))}
        </ol>
        <Switch label="Final swirl" on={recipe.finalSwirl} onChange={(finalSwirl) => setRecipe({ finalSwirl })} />
      </Card>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[520px] bg-linear-to-t from-page from-75% to-transparent px-4 pb-[calc(max(12px,env(safe-area-inset-bottom))+88px)] pt-8">
        <Button
          icon={Play}
          className="pointer-events-auto min-h-16 text-lg"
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
    </>
  );
}
