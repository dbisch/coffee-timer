import { useId } from 'react';

const CONE = 'M21 11H79L57 42H43Z';
const FLASK = 'M43 58H57L78 80C82 85 80 89 74 89H26C20 89 18 85 22 80Z';

/** A Chemex that doubles as an hourglass. public/favicon.svg and the icons use the same shapes. */
export function Logo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="14 6 72 88" className={className} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <clipPath id={id}>
        <path d="M0 74H100V100H0Z" />
      </clipPath>
      <path d={CONE} fill="currentColor" stroke="currentColor" />
      <path d={FLASK} fill="currentColor" stroke="currentColor" />
      <path d={FLASK} fill="var(--s2)" stroke="var(--s2)" clipPath={`url(#${id})`} />
      <path d="M41.5 50H58.5" stroke="var(--s2)" />
    </svg>
  );
}
