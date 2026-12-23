import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let timeout: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

function set(t: Toast | null) {
  current = t;
  for (const l of listeners) l();
}

export function showToast(text: string, action?: Toast['action'], ms = 6000): void {
  clearTimeout(timeout);
  set({ id: nextId++, text, action });
  if (Number.isFinite(ms)) timeout = setTimeout(() => set(null), ms);
}

export function hideToast(): void {
  clearTimeout(timeout);
  set(null);
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
