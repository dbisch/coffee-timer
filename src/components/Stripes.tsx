import { useId } from 'react';

export const STAGE_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)'] as const;

/** The David OS mark. Three slashes, three pours. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 44" className={className} strokeWidth="10" strokeLinecap="round" aria-hidden>
      {STAGE_COLORS.map((c, i) => (
        <path key={c} d={`M${6 + i * 19.5} 38.5 L${25.3 + i * 19.5} 6`} stroke={c} />
      ))}
    </svg>
  );
}

/** One slash, used to key a row to its pour. */
export function Slash({ stage, dim = false }: { stage: number; dim?: boolean }) {
  return (
    <svg viewBox="0 0 30 44" className="h-6 w-4 shrink-0" strokeWidth="10" strokeLinecap="round" aria-hidden>
      <path d="M6 38.5 L24 6" stroke={dim ? 'var(--line)' : STAGE_COLORS[stage]} />
    </svg>
  );
}

const TOP = 34;
const BOTTOM = 186;

/** Live gauge: each slash fills from the bottom as its stage runs. `fills` are 0 to 1. */
export function PourGauge({ fills, labels, current }: { fills: number[]; labels: string[]; current: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 360 252" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
      {fills.map((fill, i) => {
        const d = `M${44 + i * 96} ${BOTTOM} L${134 + i * 96} ${TOP}`;
        const height = (BOTTOM - TOP + 56) * fill;
        const on = i === current;
        return (
          <g key={i}>
            <clipPath id={`${id}${i}`}>
              <rect x="0" y={BOTTOM + 28 - height} width="360" height={height} />
            </clipPath>
            <path d={d} strokeWidth="54" strokeLinecap="round" stroke={on ? 'var(--track)' : 'var(--card)'} />
            <path d={d} strokeWidth="54" strokeLinecap="round" stroke={STAGE_COLORS[i]} clipPath={`url(#${id}${i})`} />
            <text
              x={44 + i * 96}
              y={242}
              textAnchor="middle"
              fontSize="17"
              fontWeight={on ? 600 : 400}
              fill={on ? 'var(--ink)' : 'var(--muted)'}
            >
              {labels[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
