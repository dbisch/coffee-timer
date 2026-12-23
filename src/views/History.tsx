import { useMemo, useState, type ReactNode } from 'react';
import { Search, Star, X } from 'lucide-react';
import { fmtClock, fmtDay, fmtNum, fmtRatio, fmtTime } from '../lib/format';
import { useNow } from '../lib/hooks';
import { useStore } from '../lib/store';
import { TASTES } from '../lib/suggest';
import type { Brew, TasteTag } from '../lib/types';
import { TopBar } from '../components/TopBar';
import { Card, cx } from '../components/ui';

const tagShort = (t: TasteTag) => TASTES.find((x) => x.value === t)!.short;

function searchText(b: Brew, now: number): string {
  const date = new Date(b.at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return [b.beanName, b.note, b.recipe.grind, fmtRatio(b.recipe.ratio), `${fmtNum(b.recipe.dose)} g`, date, fmtDay(b.at, now), ...b.tags.map((t) => TASTES.find((x) => x.value === t)!.label)]
    .join(' ')
    .toLowerCase();
}

function BrewRow({ brew, now, onOpen }: { brew: Brew; now: number; onOpen: () => void }) {
  const { recipe: r } = brew;
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={onOpen} className="w-full py-4 text-left active:scale-[0.99]!">
        <span className="title flex items-baseline justify-between gap-3 text-xl">
          <span className={cx('min-w-0 truncate', brew.tags.length === 0 && 'text-muted')}>{brew.tags.map(tagShort).join(', ') || 'Not tasted'}</span>
          <span>{fmtClock(brew.totalMs / 1000)}</span>
        </span>
        <span className="mt-1 flex items-center justify-between gap-3 text-[15px]">
          <span>
            {fmtNum(r.dose)} g / {brew.water} g, {fmtRatio(r.ratio)}, grind {r.grind}
          </span>
          {brew.rating !== null && (
            <span role="img" aria-label={`${brew.rating} of 5 stars`} className="flex shrink-0 gap-0.5">
              {Array.from({ length: brew.rating }, (_, i) => (
                <Star key={i} size={13} fill="currentColor" strokeWidth={0} aria-hidden />
              ))}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[15px] text-muted">
          {brew.sample && 'Sample, '}
          {fmtDay(brew.at, now)}, {fmtTime(brew.at)}, {brew.beanName}
        </span>
        {brew.note && <span className="mt-2 block text-[15px]">{brew.note}</span>}
      </button>
    </li>
  );
}

export function History({ banner, onOpenBrew }: { banner: ReactNode; onOpenBrew: (id: string) => void }) {
  const brews = useStore((s) => s.brews);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<TasteTag | null>(null);
  const now = useNow(60_000);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return brews.filter((b) => {
      if (tag && !b.tags.includes(tag)) return false;
      if (words.length === 0) return true;
      const text = searchText(b, now);
      return words.every((w) => text.includes(w));
    });
  }, [brews, query, tag, now]);

  const chip = (label: string, on: boolean, onClick: () => void) => (
    <button key={label} type="button" aria-pressed={on} onClick={onClick} className={cx('min-h-11 shrink-0 rounded-full px-4 text-[15px] font-medium', on ? 'bg-solid text-on-solid' : 'bg-card')}>
      {label}
    </button>
  );

  return (
    <div>
      <TopBar title="History" />
      {banner}
      <div className="relative">
        <Search size={20} className="pointer-events-none absolute left-[18px] top-[18px] text-muted" aria-hidden />
        <input type="search" aria-label="Search brews" placeholder="Search beans, notes, grind" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} className="h-14 w-full rounded-full bg-card pl-12 pr-14" />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-1.5 top-1.5 grid size-11 place-items-center text-muted">
            <X size={18} aria-hidden />
          </button>
        )}
      </div>
      <div className="no-scrollbar -mx-4 my-2.5 flex gap-2 overflow-x-auto px-4">
        {chip('All', tag === null, () => setTag(null))}
        {TASTES.map((t) => chip(t.short, tag === t.value, () => setTag(tag === t.value ? null : t.value)))}
      </div>
      {shown.length > 0 ? (
        <Card className="rise py-1">
          <ul>
            {shown.map((b) => (
              <BrewRow key={b.id} brew={b} now={now} onOpen={() => onOpenBrew(b.id)} />
            ))}
          </ul>
        </Card>
      ) : (
        <Card>
          <p className="title text-xl">{brews.length === 0 ? 'No brews yet' : 'No matches'}</p>
          <p className="mt-1 text-muted">{brews.length === 0 ? 'Finish a brew and it lands here.' : 'Try another word or taste.'}</p>
        </Card>
      )}
    </div>
  );
}
