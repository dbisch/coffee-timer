import { isoDay } from './format';
import { getState } from './store';
import { serializeBackup } from './storage';

/** Returns false if the person closed the share sheet without saving. */
export async function exportBackup(): Promise<boolean> {
  const now = Date.now();
  const file = new File([serializeBackup(getState(), now)], `pourlog-${isoDay(now)}.json`, { type: 'application/json' });

  // Home Screen apps on iOS can't download files, so go through the share sheet ("Save to Files").
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
