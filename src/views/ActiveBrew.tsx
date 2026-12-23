import { Pause, Play, RotateCcw } from 'lucide-react';
import { completeDrawdown, resetBrew, togglePause } from '../lib/actions';
import { fmtClock } from '../lib/format';
import { useElapsed, useStageChimes, useWakeLock } from '../lib/hooks';
import { gramsAt, paceAt, stageIndexAt, stagesFor, windowFor } from '../lib/recipe';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import type { Timer } from '../lib/types';
import { DrainJug, PourJug } from '../components/Jug';
import { SoundButton } from '../components/TopBar';
import { Button, cx, RoundButton } from '../components/ui';

/** Past this, the brew was probably forgotten, so let the phone sleep again. */
const FORGOTTEN_SECONDS = 15 * 60;

const HEADINGS = ['Bloom with', 'First pour to', 'Final pour to'];

function Headline({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <>
      <p className="display text-[30px]">{label}</p>
      <p className="rise display -ml-1 whitespace-nowrap text-[min(29vw,17dvh,128px)] leading-none!">
        {value}
        {unit && <span className="display ml-[0.12em] text-[0.45em]">{unit}</span>}
      </p>
    </>
  );
}

export function ActiveBrew({ timer }: { timer: Extract<Timer, { phase: 'active' }> }) {
  const { recipe, clock } = timer;
  const settings = useStore((s) => s.settings);
  const ms = useElapsed(clock);
  const sec = ms / 1000;
  const whole = Math.floor(sec);
  const paused = clock.startedAt === null;
  const forgotten = sec > FORGOTTEN_SECONDS;

  const stages = stagesFor(recipe);
  const index = stageIndexAt(stages, sec);
  const stage = stages[index];
  const next = stages[index + 1];
  const water = stages[2].target;
  const pourEnd = recipe.schedule.finalEnd;
  const window = windowFor(recipe.dose, settings);

  const wake = useWakeLock(!paused && !forgotten);
  useStageChimes(ms, stages.map((s) => s.end), settings.sound);

  const toggle = () => {
    unlockAudio();
    togglePause();
  };

  // The jug runs dry exactly when the target window closes.
  const drained = (t: number) => Math.min(1, Math.max(0, (window.max - t) / Math.max(1, window.max - pourEnd)));
  const pace = paceAt(stages, sec);

  // Whole seconds, so the countdown and the elapsed clock change on the same tick.
  const left = stage ? stage.end - whole : 0;
  const upcoming = next ? `${next.name.toLowerCase()} to ${next.target} g` : 'stop and let it drain';
  const drainNote = forgotten
    ? 'Forgot to tap? Mark it complete, then fix the time.'
    : recipe.finalSwirl && whole < pourEnd + 15
      ? 'One gentle swirl, then let it drain'
      : whole < window.min
        ? `${fmtClock(window.min - whole)} until your window`
        : whole <= window.max
          ? 'In your window'
          : `${fmtClock(whole - window.max)} past your window`;

  return (
    <main className="fixed inset-0 z-10 mx-auto flex max-w-[520px] flex-col px-3 pt-safe">
      <header className="flex h-16 shrink-0 items-center justify-between px-1">
        <RoundButton icon={RotateCcw} label="Reset" onClick={resetBrew} />
        <p className="text-center">
          {stage && (
            <span className="title block text-[22px] leading-tight">
              <span className="sr-only">Elapsed </span>
              {fmtClock(sec)}
            </span>
          )}
          {(paused || wake === 'unavailable') && <span className="block text-sm text-warn">{paused ? 'Paused' : 'Screen may sleep'}</span>}
        </p>
        <SoundButton />
      </header>

      {stage ? (
        <PourJug
          level={gramsAt(stages, sec) / water}
          marks={stages.map((s, i) => ({ at: s.target / water, label: `${s.target} g`, strong: i === index }))}
          tag={pace === null ? null : `${pace} g now`}
          dim={paused}
          top={<Headline key={index} label={HEADINGS[index]!} value={String(stage.target)} unit="g" />}
          bottom={
            <>
              <p className="display text-[60px] leading-none!">{fmtClock(left)}</p>
              <p className="mt-1.5 text-[17px] leading-snug">{left <= 5 ? <span className="font-semibold">Get ready: {upcoming}</span> : <>then {upcoming}</>}</p>
            </>
          }
        />
      ) : (
        <DrainJug
          level={drained(sec)}
          opens={drained(window.min)}
          opensLabel={fmtClock(window.min)}
          closesLabel={fmtClock(window.max)}
          inWindow={whole >= window.min && whole <= window.max}
          dim={paused}
          top={<Headline label="Draining" value={fmtClock(sec)} />}
          bottom={<p className="title text-[24px] leading-tight">{drainNote}</p>}
        />
      )}

      <p className="sr-only" aria-live="assertive">
        {stage ? `${HEADINGS[index]} ${stage.target} grams` : 'Pouring done. Let it drain.'}
      </p>

      <div className="pb-safe flex shrink-0 items-center gap-2.5 pt-3">
        {stage ? (
          <Button icon={paused ? Play : Pause} tone={paused ? 'solid' : 'field'} className={cx('min-h-[72px] text-xl', !paused && 'bg-card!')} onClick={toggle}>
            {paused ? 'Resume' : 'Pause'}
          </Button>
        ) : (
          <>
            <RoundButton icon={paused ? Play : Pause} label={paused ? 'Resume' : 'Pause'} size={72} onClick={toggle} />
            <Button className="min-h-[72px] px-3!" onClick={completeDrawdown}>
              Mark Drawdown Complete
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
