import type { ReactNode } from 'react';
import { STAGE_COLORS } from './Stripes';
import { cx } from './ui';

export interface Mark {
  /** 0 is the bottom of the jug, 1 is full. */
  at: number;
  label: string;
  strong: boolean;
}

/** Headroom above "full", so the top mark and the tag have somewhere to sit. */
const FULL = 0.93;
const y = (at: number) => `${at * FULL * 100}%`;

/**
 * The contents are drawn twice, once on the empty jug and once on the water, and the water copy is
 * clipped at the waterline. That keeps every word readable while the level moves through it.
 */
function Vessel({ level, dim, water, waterText, face, children }: { level: number; dim: boolean; water: ReactNode; waterText: string; face: ReactNode; children?: ReactNode }) {
  return (
    <div className={cx('relative min-h-0 flex-1 overflow-hidden rounded-[36px] bg-card transition-opacity duration-300', dim && 'opacity-60')}>
      <div className="absolute inset-0">{face}</div>
      <div aria-hidden className={cx('absolute inset-0', waterText)} style={{ clipPath: `inset(${(1 - level * FULL) * 100}% 0 0 0)` }}>
        {water}
        {face}
      </div>
      {children}
    </div>
  );
}

/** Fills with one color per pour. The tag rides the waterline and says what the scale should read. */
export function PourJug({ level, marks, tag, dim, top, bottom }: { level: number; marks: Mark[]; tag: string | null; dim: boolean; top: ReactNode; bottom: ReactNode }) {
  const bloom = marks[0]?.at ?? 0;
  const face = (
    <>
      {marks.map((m) => (
        <span
          key={m.label}
          className={cx('absolute right-0 flex items-end gap-2 transition-opacity duration-300', m.strong && 'font-semibold', tag !== null && Math.abs(m.at - level) < 0.065 && 'opacity-0')}
          style={{ bottom: y(m.at) }}
        >
          <span className="pb-1.5 text-[17px] leading-none">{m.label}</span>
          <span className={cx('rounded-l-full bg-current', m.strong ? 'h-1 w-6' : 'h-0.5 w-4')} />
        </span>
      ))}
      <div className="absolute left-5 top-5">{top}</div>
      {/* Sits just above the bloom line, where the water rests for most of the first minute. */}
      <div className="absolute left-5 right-[104px]" style={{ bottom: `calc(${y(bloom)} + 14px)` }}>
        {bottom}
      </div>
    </>
  );
  const water = marks.map((m, i) => {
    const from = marks[i - 1]?.at ?? 0;
    return <span key={i} className="absolute inset-x-0" style={{ bottom: y(from), height: `calc(${y(m.at)} - ${y(from)} + 1px)`, background: STAGE_COLORS[i] }} />;
  });
  return (
    <Vessel level={level} dim={dim} water={water} waterText="text-on-pour" face={face}>
      {tag !== null && (
        <span className="title absolute right-3 translate-y-1/2 rounded-full bg-solid px-3.5 py-2 text-[17px] leading-none text-on-solid" style={{ bottom: y(level) }}>
          {tag}
        </span>
      )}
    </Vessel>
  );
}

/** Empties toward the end of the target window, and turns green once finishing would be on time. */
export function DrainJug({ level, opens, opensLabel, closesLabel, inWindow, dim, top, bottom }: {
  level: number;
  /** Where the window starts, on the same 0 to 1 scale. */
  opens: number;
  opensLabel: string;
  closesLabel: string;
  inWindow: boolean;
  dim: boolean;
  top: ReactNode;
  bottom: ReactNode;
}) {
  const face = (
    <>
      <span className="absolute inset-x-0 h-0.5 bg-current opacity-30" style={{ bottom: y(opens) }} />
      <span className="absolute left-5 pb-2 text-[17px] leading-none" style={{ bottom: y(opens) }}>
        Target window
      </span>
      <span className="absolute right-5 pb-2 text-[17px] font-semibold leading-none" style={{ bottom: y(opens) }}>
        {opensLabel}
      </span>
      <span className="absolute bottom-6 right-5 text-[17px] font-semibold leading-none">{closesLabel}</span>
      <div className="absolute left-5 top-5">{top}</div>
      <div className="absolute bottom-5 left-5 right-[88px]">{bottom}</div>
    </>
  );
  return (
    <Vessel
      level={level}
      dim={dim}
      water={<span className={cx('absolute inset-0 transition-colors duration-500', inWindow ? 'bg-s3' : 'bg-track')} />}
      waterText={inWindow ? 'text-on-pour' : 'text-ink'}
      face={face}
    />
  );
}
