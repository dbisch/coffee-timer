export type TasteTag = 'balanced' | 'bitter' | 'sour' | 'watery' | 'strong';
export type RoastLevel = 'light' | 'medium' | 'medium-dark' | 'dark';

/** Pour schedule. Grams are derived from dose and water; times are seconds from the start. */
export interface Schedule {
  bloomMultiple: number;
  mainPct: number;
  bloomEnd: number;
  /** When the final pour starts. */
  mainEnd: number;
  /** Seconds to wait before the final pour, so some water drains first. 0 pours straight through. */
  mainRest: number;
  finalEnd: number;
}

export interface Recipe {
  dose: number;
  ratio: number;
  /** C3 ESP notation, always normalized to rotation.number.click */
  grind: string;
  schedule: Schedule;
  finalSwirl: boolean;
}

export interface Bag {
  id: string;
  name: string;
  roast: RoastLevel;
  /** YYYY-MM-DD */
  roastDate: string | null;
  startGrams: number;
  /** Manual correction, so "grams left" can be matched to a real scale. */
  adjustGrams: number;
  /** True only for the pre-seeded bag, whose starting weight is a guess until edited. */
  isGuess: boolean;
}

export interface Brew {
  id: string;
  at: number;
  bagId: string | null;
  beanName: string;
  recipe: Recipe;
  water: number;
  /** Start to drawdown complete. */
  totalMs: number;
  tags: TasteTag[];
  rating: number | null;
  note: string;
  sample: boolean;
}

export interface Settings {
  theme: 'dark' | 'light';
  sound: boolean;
  /** Finish-time window for a 20 g dose, in seconds. */
  windowMin: number;
  windowMax: number;
  /** Seconds the window moves later for each gram above 20 g. */
  secondsPerGram: number;
}

/** bankedMs holds time from before the last pause. startedAt is null while paused. */
export interface Clock {
  bankedMs: number;
  startedAt: number | null;
}

export type Timer =
  | { phase: 'idle' }
  | { phase: 'active'; clock: Clock; recipe: Recipe; bagId: string | null }
  | { phase: 'review'; clock: Clock; brewId: string };

export interface AppData {
  recipe: Recipe;
  bags: Bag[];
  activeBagId: string | null;
  brews: Brew[];
  settings: Settings;
  demoDismissed: boolean;
}

export interface AppState extends AppData {
  timer: Timer;
}
