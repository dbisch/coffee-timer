import { Pause, Play, RotateCcw } from 'lucide-react';
import { completeDrawdown, resetBrew, togglePause } from '../lib/actions';
import { fmtClock } from '../lib/format';
import { useElapsed, useStageChimes, useWakeLock } from '../lib/hooks';
import { paceAt, stageIndexAt, stagesFor, windowFor } from '../lib/recipe';
import { unlockAudio } from '../lib/sound';
import { useStore } from '../lib/store';
import type { Timer } from '../lib/types';
import { SoundButton } from '../components/Header';
import { PourGauge, Slash } from '../components/Stripes';
import { Button, cx, RoundButton } from '../components/ui';
import { WindowMeter } from '../components/WindowMeter';

/** Past this, the brew was probably forgotten, so let the phone sleep again. */
const FORGOTTEN_SECONDS = 15 * 60;

export function ActiveBrew({ timer }: { timer: Extract<Timer, { phase: 'active' }> }) {
  const { recipe, clock } = timer;
  const settings = useStore((s) => s.settings);
  const ms = useElapsed(clock);
  const sec = ms / 1000;
  const paused = clock.startedAt === null;
  const forgotten = sec > FORGOTTEN_SECONDS;

  const stages = stagesFor(recipe);
  const index = stageIndexAt(stages, sec);
  const stage = stages[index];
  const next = stages[index + 1];
  const pace = paceAt(stages, sec);
  const window = windowFor(recipe.dose, settings);
  // Rounded up so the countdown and the elapsed clock change on the same tick.
  const left = stage ? stage.end - Math.floor(sec) : 0;
  const soon = !!stage && left <= 5;

  const wake = useWakeLock(!paused && !forgotten);
  useStageChimes(ms, stages.map((s) => s.end), settings.sound);

  const whole = Math.floor(sec);
  const drainStatus = forgotten
    ? 'Forgot to tap? Mark it complete, then fix the time.'
    : recipe.finalSwirl && whole < recipe.schedule.finalEnd + 15
      ? 'One gentle swirl, then let it drain'
      : whole < window.min
        ? `${fmtClock(window.min - whole)} until your window`
        : whole <= window.max
          ? 'In your window'
          : `${fmtClock(whole - window.max)} past your window`;

  return (
    <main className="fixed inset-0 z-10 mx-auto flex max-w-[520px] flex-col px-4 pt-safe">
      <header className="flex h-16 shrink-0 items-center gap-2">
        <span aria-hidden className={cx('size-2 shrink-0 rounded-full', wake === 'on' ? 'bg-s3' : 'bg-s2')} />
        <p className="min-w-0 flex-1 truncate text-[15px] text-muted">
          {wake === 'on' ? 'Screen stays on' : paused ? 'Paused' : wake === 'unavailable' ? 'Screen may sleep on this device' : 'Brewing'}
        </p>
        <SoundButton />
      </header>

      <div aria-live="polite" className="shrink-0">
        <p className="display text-[30px] text-soft">{stage ? (index === 0 ? 'Bloom. Pour to' : `${stage.name} to`) : 'Draining'}</p>
        <p key={index} className="rise display -ml-1 text-[min(35vw,17dvh,152px)] leading-[0.98]!">
          {stage ? (
            <>
              {stage.target}
              <span className="display ml-[0.12em] text-[0.5em] text-soft">g</span>
            </>
          ) : (
            <span aria-live="off">{fmtClock(sec)}</span>
          )}
        </p>
      </div>

      <div className="min-h-0 flex-1 py-2">
        <PourGauge
          current={index}
          labels={stages.map((s) => `${s.target} g`)}
          fills={stages.map((s) => Math.min(1, Math.max(0, (sec - s.start) / (s.end - s.start))))}
        />
      </div>

      <section className={cx('shrink-0 rounded-card bg-card transition-opacity', paused && 'opacity-60')}>
        {stage ? (
          <>
            <div className="flex items-end justify-between px-[18px] pb-3.5 pt-4">
              <div>
                <p className="display text-[58px] leading-none!">{fmtClock(left)}</p>
                <p className="mt-1 text-[15px] text-muted">{index === 0 ? 'left in the bloom' : 'left to pour'}</p>
              </div>
              <dl className="grid grid-cols-[auto_auto] items-baseline gap-x-3 gap-y-1 pb-0.5 text-right">
                {pace !== null && (
                  <>
                    <dt className="text-[15px] text-muted">Scale now</dt>
                    <dd className="title text-[22px]">{pace} g</dd>
                  </>
                )}
                <dt className="text-[15px] text-muted">Elapsed</dt>
                <dd className="title text-[22px]">{fmtClock(sec)}</dd>
              </dl>
            </div>
            <div className={cx('mx-[18px] flex min-h-14 items-center gap-2.5 border-t border-line transition-opacity', soon && 'font-medium')}>
              <span className={soon ? 'text-ink' : 'text-muted'}>{soon ? 'Get ready' : 'Next'}</span>
              <Slash stage={index + 1} dim={!next} />
              <span className="font-medium">{fmtClock(stage.end)}</span>
              <span className={cx('min-w-0 truncate', !soon && 'text-muted')}>{next ? `${next.name} to ${next.target} g` : 'Stop and let it drain'}</span>
            </div>
          </>
        ) : (
          <div className="px-[18px] pb-4 pt-4">
            <p className="title mb-5 text-xl">{drainStatus}</p>
            <WindowMeter seconds={sec} window={window} from={recipe.schedule.finalEnd} />
          </div>
        )}
      </section>

      <div className="pb-safe flex shrink-0 items-center gap-2.5 pt-3">
        <RoundButton icon={RotateCcw} label="Reset" size={64} onClick={resetBrew} />
        {index < 2 ? (
          <Button
            icon={paused ? Play : Pause}
            className="min-h-16 text-lg"
            onClick={() => {
              unlockAudio();
              togglePause();
            }}
          >
            {paused ? 'Resume' : 'Pause'}
          </Button>
        ) : (
          <>
            <RoundButton
              icon={paused ? Play : Pause}
              label={paused ? 'Resume' : 'Pause'}
              size={64}
              onClick={() => {
                unlockAudio();
                togglePause();
              }}
            />
            <Button className="min-h-16 px-3! leading-tight" onClick={completeDrawdown}>
              Mark Drawdown Complete
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
