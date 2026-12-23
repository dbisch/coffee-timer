import { useSyncExternalStore } from 'react';
import type { AppState } from './types';
import { parseState } from './storage';
import { seedData } from './seed';

/** index.html reads the theme from this same key before first paint. */
export const STORAGE_KEY = 'pourlog:v1';
const DAMAGED_KEY = 'pourlog:damaged';

const listeners = new Set<() => void>();
let saveFailed = false;

function load(): AppState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return parseState(JSON.parse(raw));
  } catch {
    // Keep unreadable data aside instead of overwriting it with a fresh start.
    try {
      if (raw) localStorage.setItem(DAMAGED_KEY, raw);
    } catch {
      saveFailed = true;
    }
  }
  return { ...seedData(Date.now()), timer: { phase: 'idle' } };
}

let state = load();

function emit() {
  for (const l of listeners) l();
}

export function getState(): AppState {
  return state;
}

export function setState(fn: (s: AppState) => AppState): void {
  const next = fn(state);
  if (next === state) return;
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The selector must return something already in state (or a primitive), not a new object. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export function useSaveFailed(): boolean {
  return useSyncExternalStore(subscribe, () => saveFailed);
}

// Keep two open tabs from overwriting each other.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      state = parseState(JSON.parse(e.newValue));
      emit();
    } catch {
      // Ignore a write this version can't read.
    }
  });
}
