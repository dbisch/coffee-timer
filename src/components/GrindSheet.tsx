import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { setRecipe } from '../lib/actions';
import { CLICKS_PER_NUMBER, formatClicks, MAX_CLICKS, MIN_CLICKS, parseGrind, toClicks } from '../lib/grind';
import { Button, cx, Sheet } from './ui';

const TICK = 16;

/** The C3 ESP dial laid flat: one tick per click, a tall tick at each number. Swipe or use the buttons. */
function DialRuler({ clicks, onChange }: { clicks: number; onChange: (c: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const swiping = useRef(false);
  const placed = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (swiping.current) return;
    ref.current!.scrollTo({ left: clicks * TICK, behavior: placed.current ? 'smooth' : 'instant' });
    placed.current = true;
  }, [clicks]);

  const startSwipe = () => (swiping.current = true);
  return (
    <div className="relative -mx-[18px]" aria-hidden>
      <div
        ref={ref}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto pb-1 pt-3"
        onTouchStart={startSwipe}
        onTouchMove={startSwipe}
        onWheel={startSwipe}
        onPointerDown={startSwipe}
        onScroll={(e) => {
          if (!swiping.current) return;
          // Not every Safari has the scrollend event, so treat a short quiet spell as the end of the swipe.
          clearTimeout(settle.current);
          settle.current = setTimeout(() => (swiping.current = false), 150);
          const c = Math.min(MAX_CLICKS, Math.max(MIN_CLICKS, Math.round(e.currentTarget.scrollLeft / TICK)));
          if (c !== clicks) onChange(c);
        }}
      >
        <div className="shrink-0" style={{ width: `calc(50% - ${TICK / 2}px)` }} />
        {Array.from({ length: MAX_CLICKS + 1 }, (_, c) => {
          const major = c % CLICKS_PER_NUMBER === 0;
          return (
            <div key={c} className="relative flex h-[68px] shrink-0 snap-center justify-center" style={{ width: TICK }}>
              <span className={cx('w-0.5 rounded-full', major ? 'h-9 bg-soft' : 'h-5 bg-line')} />
              {major && (
                <span className="absolute bottom-0 text-sm text-muted">
                  {Math.floor(c / 30)}.{(c % 30) / 3}
                </span>
              )}
            </div>
          );
        })}
        <div className="shrink-0" style={{ width: `calc(50% - ${TICK / 2}px)` }} />
      </div>
      <span className="pointer-events-none absolute left-1/2 top-1 h-12 w-1.5 -translate-x-1/2 rounded-full bg-s2 ring-4 ring-card" />
      <span className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-linear-to-r from-card to-transparent" />
      <span className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-linear-to-l from-card to-transparent" />
    </div>
  );
}

export function GrindSheet({ value, onClose }: { value: string; onClose: () => void }) {
  const [text, setText] = useState(value);
  const [clicks, setClicks] = useState(() => toClicks(value));
  const parsed = parseGrind(text);

  const move = (c: number) => {
    const next = Math.min(MAX_CLICKS, Math.max(MIN_CLICKS, c));
    setClicks(next);
    setText(formatClicks(next));
  };

  return (
    <Sheet title="Grind setting" onClose={onClose}>
      {(close) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!parsed.ok) return;
            setRecipe({ grind: parsed.value });
            close();
          }}
        >
          <input
            aria-label="C3 ESP setting, rotation.number.click"
            aria-invalid={!parsed.ok}
            aria-describedby="grind-note"
            inputMode="decimal"
            autoComplete="off"
            maxLength={8}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const p = parseGrind(e.target.value);
              if (p.ok) setClicks(p.clicks);
            }}
            className="display h-24 w-full rounded-2xl bg-transparent text-center text-[76px]"
          />
          <p id="grind-note" role={parsed.ok ? undefined : 'alert'} className={cx('mb-3 mt-1.5 text-center text-[15px]', parsed.ok ? 'text-muted' : 'text-warn')}>
            {parsed.ok ? 'rotation . number . click' : parsed.error}
          </p>
          <DialRuler clicks={clicks} onChange={move} />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Button tone="field" icon={Minus} onClick={() => move(clicks - 1)}>
              Finer
            </Button>
            <Button tone="field" icon={Plus} onClick={() => move(clicks + 1)}>
              Coarser
            </Button>
          </div>
          <Button type="submit" disabled={!parsed.ok} className="mt-2.5">
            Set grind
          </Button>
        </form>
      )}
    </Sheet>
  );
}
