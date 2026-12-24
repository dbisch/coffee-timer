let ctx: AudioContext | null = null;

/** iOS only lets audio start from a tap, so every brew control calls this first. */
export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}

/** Picks sound back up after a call or a trip to another app. Never creates a context without a tap. */
export function resumeAudio(): void {
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
}

function tone(ac: AudioContext, freq: number, at: number, length: number, peak: number) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

/** Each stage climbs a note, and the end of pouring falls back, so they can be told apart by ear.
 * In order: first pour, final pour, done pouring, stop and wait. */
const CHIMES = [
  [523.25, 783.99],
  [659.25, 987.77],
  [987.77, 659.25, 523.25],
  [659.25, 523.25],
];

export function chime(index: number): void {
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime + 0.02;
  CHIMES[index]?.forEach((f, i) => tone(ctx!, f, start + i * 0.16, 0.9, 0.18));
}
