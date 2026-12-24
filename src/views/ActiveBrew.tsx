import { Pause, Play, RotateCcw } from 'lucide-react';
import { completeDrawdown, resetBrew, togglePause } from '../lib/actions';
import { fmtClock } from '../lib/format';
import { useElapsed, useStageChimes, useWakeLock, type Cue } from '../lib/hooks';
import { gramsAt, paceAt, stageIndexAt, stagesFor, windowFor } from '../lib/recipe';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import type { Timer } from '../lib/types';
import { DrainJug, PourJug } from '../components/Jug';
import { SoundButton } from '../components/TopBar';
import { Button, cx, RoundButton } from '../components/ui';

/** Past this, the brew was probably forgotten, so let the phone sleep again. */
const FORGOTTEN_SECONDS = 15 * 60;

function Headline({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <>
      <p className="display whitespace-nowrap text-[min(30px,8vw)]">{label}</p>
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
  const water = stages[2].target;
  const pourEnd = recipe.schedule.finalEnd;
  const window = windowFor(recipe.dose, settings);

  const wake = useWakeLock(!paused && !forgotten);
  const noWait = stages[1].pourEnd === stages[1].end;
  const cues: Cue[] = [
    { at: stages[0].end, sound: 0 },
    ...(noWait ? [] : [{ at: stages[1].pourEnd, sound: 3 }]),
    { at: stages[1].end, sound: 1 },
    { at: stages[2].end, sound: 2 },
  ];
  useStageChimes(ms, cues, settings.sound);

  const toggle = () => {
    unlockAudio();
    togglePause();
  };

  // The jug runs dry exactly when the target window closes.
  const drained = (t: number) => Math.min(1, Math.max(0, (window.max - t) / Math.max(1, window.max - pourEnd)));
  const pace = paceAt(stages, sec);

  // Only ever say what to do now. A "then stop" under a running countdown reads as "stop".
  const resting = !!stage && sec >= stage.pourEnd;
  // Whole seconds, so the countdown and the elapsed clock change on the same tick.
  const left = stage ? (resting ? stage.end : stage.pourEnd) - whole : 0;
  const soon = left <= 5;
  const action = !stage
    ? whole < pourEnd + 6
      ? 'Stop pouring'
      : 'Let it drain'
    : resting
      ? 'Wait'
      : index === 2 && noWait
        ? 'Keep pouring to'
        : 'Pour now to';
  const detail = !stage
    ? ''
    : resting
      ? soon
        ? 'Get ready to pour'
        : index === 0
          ? `Start pouring at ${fmtClock(stage.end)}`
          : `Let some drain, final pour at ${fmtClock(stage.end)}`
      : index === 0
        ? 'Wet all the grounds'
        : soon
          ? index === 1 && noWait
            ? `Don’t stop, keep going to ${water} g`
            : `Almost there, stop at ${stage.target} g`
          : `left to reach ${stage.target} g${index === 2 ? ', your last pour' : ''}`;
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
          top={resting ? <Headline key={`wait-${index}`} label={action} value={fmtClock(left)} /> : <Headline key={index} label={action} value={String(stage.target)} unit="g" />}
          bottom={
            <>
              {index > 0 && !resting && <p className="display text-[60px] leading-none!">{fmtClock(left)}</p>}
              <p className={cx('mt-1.5 leading-snug', index === 0 || resting ? 'title text-[24px]' : 'text-[17px]', soon && 'font-semibold')}>{detail}</p>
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
          top={<Headline label={action} value={fmtClock(sec)} />}
          bottom={<p className="title text-[24px] leading-tight">{drainNote}</p>}
        />
      )}

      <p className="sr-only" aria-live="assertive">
        {stage && !resting ? `${action} ${stage.target} grams` : action}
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
