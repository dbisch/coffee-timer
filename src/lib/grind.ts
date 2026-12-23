/**
 * Timemore C3 ESP dial: 30 clicks per rotation, 10 numbers per rotation, 3 clicks per number.
 * "1.6.2" is 1 rotation, number 6, click 2. One click coarser is "1.7.0".
 */
export const CLICKS_PER_NUMBER = 3;
export const NUMBERS_PER_ROTATION = 10;
export const MAX_ROTATION = 3;
export const HOPPER_GRAMS = 20;

const CLICKS_PER_ROTATION = CLICKS_PER_NUMBER * NUMBERS_PER_ROTATION;
export const MIN_CLICKS = 1;
export const MAX_CLICKS = (MAX_ROTATION + 1) * CLICKS_PER_ROTATION - 1;

export type GrindResult = { ok: true; clicks: number; value: string } | { ok: false; error: string };

export function formatClicks(clicks: number): string {
  const c = Math.min(MAX_CLICKS, Math.max(MIN_CLICKS, Math.round(clicks)));
  const rotation = Math.floor(c / CLICKS_PER_ROTATION);
  const number = Math.floor((c % CLICKS_PER_ROTATION) / CLICKS_PER_NUMBER);
  return `${rotation}.${number}.${c % CLICKS_PER_NUMBER}`;
}

/** Accepts "1.6" (click 0) and "1.6.2". Commas count as dots for keypads that only offer a comma. */
export function parseGrind(input: string): GrindResult {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(input.trim().replace(/,/g, '.'));
  if (!m) return { ok: false, error: 'Use rotation.number.click, like 1.6.2' };
  const rotation = Number(m[1]);
  const number = Number(m[2]);
  const click = Number(m[3] ?? 0);
  if (rotation > MAX_ROTATION) return { ok: false, error: `Rotation goes from 0 to ${MAX_ROTATION}` };
  if (number >= NUMBERS_PER_ROTATION) return { ok: false, error: 'The dial number goes from 0 to 9' };
  if (click >= CLICKS_PER_NUMBER) {
    return { ok: false, error: `Click is 0, 1 or 2. After ${rotation}.${number}.2 comes ${formatClicks((rotation * NUMBERS_PER_ROTATION + number + 1) * CLICKS_PER_NUMBER)}` };
  }
  const clicks = rotation * CLICKS_PER_ROTATION + number * CLICKS_PER_NUMBER + click;
  if (clicks < MIN_CLICKS) return { ok: false, error: 'At 0.0.0 the burrs are touching' };
  return { ok: true, clicks, value: formatClicks(clicks) };
}

export function toClicks(value: string): number {
  const r = parseGrind(value);
  if (!r.ok) throw new Error(r.error);
  return r.clicks;
}

export function shiftGrind(value: string, delta: number): string {
  return formatClicks(toClicks(value) + delta);
}

/** The hopper holds 20 g, so bigger doses are ground in equal batches. */
export function grindBatches(dose: number): { count: number; each: number } {
  const count = Math.max(1, Math.ceil(dose / HOPPER_GRAMS));
  return { count, each: Math.round((dose / count) * 10) / 10 };
}
