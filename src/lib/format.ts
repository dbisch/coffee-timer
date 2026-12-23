const DAY = 86_400_000;

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** "4:05" or "245" to seconds. Returns null if it isn't a time. */
export function parseClock(input: string): number | null {
  const m = /^(?:(\d{1,3})[:.,])?(\d{1,4})$/.exec(input.trim());
  if (!m) return null;
  const sec = Number(m[2]);
  if (m[1] !== undefined && (m[2]!.length !== 2 || sec > 59)) return null;
  return Number(m[1] ?? 0) * 60 + sec;
}

/** Up to one decimal, no trailing zero. */
export function fmtNum(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function fmtRatio(r: number): string {
  return `1:${fmtNum(r)}`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

function startOfDay(t: number): number {
  return new Date(t).setHours(0, 0, 0, 0);
}

export function daysBetween(from: number, to: number): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY);
}

export function fmtDay(at: number, now: number): string {
  const days = daysBetween(at, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at).toLocaleDateString('en-US', {
    weekday: sameYear ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

export function fmtTime(at: number): string {
  return new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDay(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Local midnight for YYYY-MM-DD, or null if it isn't a real date. */
export function parseIsoDay(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isoDay(d.getTime()) === s ? d.getTime() : null;
}
