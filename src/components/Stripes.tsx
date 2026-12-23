export const STAGE_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)'] as const;

/** A slash in the pour's color, used to key a row to its pour. */
export function Slash({ stage }: { stage: number }) {
  return (
    <svg viewBox="0 0 30 44" className="h-6 w-4 shrink-0" strokeWidth="10" strokeLinecap="round" aria-hidden>
      <path d="M6 38.5 L24 6" stroke={STAGE_COLORS[stage]} />
    </svg>
  );
}
