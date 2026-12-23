import { useState, type ReactNode } from 'react';
import { ChevronRight, Pencil, Plus } from 'lucide-react';
import { setActiveBag } from '../lib/actions';
import { bagLevel, ROASTS } from '../lib/bags';
import { daysBetween, fmtDay, fmtNum, parseIsoDay, plural } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useStore } from '../lib/store';
import type { Bag } from '../lib/types';
import { BagSheet } from '../components/BagSheet';
import { TopBar } from '../components/TopBar';
import { Button, Card, CheckCircle, cx, RoundButton } from '../components/ui';

const roastLabel = (b: Bag) => `${b.roast === 'medium-dark' ? 'Medium-dark' : ROASTS.find((r) => r.value === b.roast)!.label} roast`;

function roastedOn(bag: Bag, now: number): string {
  const at = bag.roastDate && parseIsoDay(bag.roastDate);
  if (!at) return 'No roast date';
  const days = daysBetween(at, now);
  return days <= 1 ? `Roasted ${fmtDay(at, now).toLowerCase()}` : `Roasted ${fmtDay(at, now)}, ${plural(days, 'day')} ago`;
}

export function Beans({ banner }: { banner: ReactNode }) {
  const bags = useStore((s) => s.bags);
  const brews = useStore((s) => s.brews);
  const activeId = useStore((s) => s.activeBagId);
  const [editing, setEditing] = useState<Bag | 'new' | null>(null);
  const now = useNow(60_000);
  const active = bags.find((b) => b.id === activeId);
  const level = active && bagLevel(active, brews);

  return (
    <>
      <TopBar title="Beans" action={<RoundButton icon={Plus} label="Add bag" onClick={() => setEditing('new')} />} />
      {banner}
      <div className="grid gap-2.5">
        {active && level ? (
          <Card className="rise relative overflow-hidden pb-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="title text-xl leading-tight">{active.name}</h2>
                <p className="mt-1 text-[15px] text-muted">
                  {roastLabel(active)}. {roastedOn(active, now)}
                </p>
              </div>
              <RoundButton icon={Pencil} label={`Edit ${active.name}`} tone="field" onClick={() => setEditing(active)} />
            </div>
            <p className="display mt-7 text-[72px]">
              {level.cups}
              <span className="display ml-2 text-[35px] text-soft">{level.cups === 1 ? 'cup' : 'cups'} left</span>
            </p>
            <p className="mt-1 text-muted">
              About {fmtNum(level.grams)} g of {fmtNum(active.startGrams)} g, at 20 g a cup
            </p>
            {level.low && (
              <p className="mt-4 flex items-center gap-2.5 font-medium text-warn">
                <span aria-hidden className="size-2 rounded-full bg-s2" />
                {level.cups === 0 ? 'Not enough for a cup. Time for a new bag.' : 'Fewer than 5 cups left. Time to reorder.'}
              </p>
            )}
            {active.isGuess && (
              <button type="button" onClick={() => setEditing(active)} className="mt-4 flex min-h-12 w-full items-center gap-2 rounded-[18px] bg-field px-4 py-2 text-left text-[15px]">
                <span className="flex-1">907 g is a placeholder. Set the real weight.</span>
                <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
              </button>
            )}
            <span aria-hidden className={cx('absolute bottom-0 left-0 h-[7px] transition-[width] duration-500', level.low ? 'bg-s2' : 'bg-ink')} style={{ width: `${level.fraction * 100}%` }} />
          </Card>
        ) : (
          <Card className="rise">
            <h2 className="title text-xl">No bags yet</h2>
            <p className="mb-5 mt-2 text-muted">Add a bag and each brew will be taken off its weight.</p>
            <Button onClick={() => setEditing('new')}>Add a bag</Button>
          </Card>
        )}

        {bags.length > 1 && (
          <Card className="rise pb-1.5">
            <h2 className="text-[15px] text-muted">Brewing from</h2>
            <ul className="mt-1">
              {bags.map((b) => {
                const l = bagLevel(b, brews);
                return (
                  <li key={b.id} className="flex items-center border-b border-line last:border-0">
                    <button type="button" aria-pressed={b.id === activeId} onClick={() => setActiveBag(b.id)} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-4 text-left">
                      <CheckCircle on={b.id === activeId} />
                      <span className="min-w-0">
                        <span className="block truncate">{b.name}</span>
                        <span className={cx('block truncate text-[15px]', l.low ? 'text-warn' : 'text-muted')}>
                          {fmtNum(l.grams)} g, {plural(l.cups, 'cup')} left
                        </span>
                      </span>
                    </button>
                    <button type="button" aria-label={`Edit ${b.name}`} onClick={() => setEditing(b)} className="-mr-3 grid size-12 place-items-center text-muted">
                      <Pencil size={19} aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>
      {editing && <BagSheet bag={editing === 'new' ? null : editing} brews={brews} onClose={() => setEditing(null)} />}
    </>
  );
}
