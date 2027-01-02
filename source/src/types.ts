import athlete from './seed/athlete.json';
import foods from './seed/foods.json';
import type { SleepHabits } from './engine/sleepHabits';

export interface LegacyRow { period: string; weight: string; bodyFat: string; visceral: string; note: string }
export type Athlete = Omit<typeof athlete, 'insights' | 'legacy' | 'failureAudit'> & { insights: { title: string; text: string }[]; legacy: LegacyRow[]; failureAudit: string[] };
export interface Trait { id: string; category: string; title: string; result: string; genes: string[]; rule: string; about?: string; area?: string }
export interface Genetics { source: string; sample: string; traits: Trait[] }
export type FoodDb = Omit<typeof foods, 'foods'> & { foods: Food[] };
export interface Food { name: string; uml: number; group: string; note?: string; aliases?: string[] }

export type Intensity = 'L' | 'M' | 'H';
export type Nutrition = 'open' | '18:6' | '16:8' | 'omad' | 'fast' | 'refeed';
export type DayMode = 'fed' | 'omad' | 'fast' | 'refeed' | 'deload';
export type SessionKey = string;

export interface Slot { day: number; session: SessionKey; intensity: Intensity; nutrition: Nutrition }
export interface Exercise { name: string; sets: number; reps: string; region: 'upper' | 'lower' | 'core'; prehab?: boolean; sub?: string }
export interface Session { title: string; kind: 'lift' | 'conditioning' | 'aerobic' | 'rest'; summary: string; exercises: Exercise[] }

export interface Protocol {
  mesocycle: { weeks: number; deloadWeek: number; deloadSetCutPct: number };
  dietBreak: { deficitWeeks: number; breakDays: number; milestoneStepKg: number; maintenanceKcal: number | null };
  readiness: { greenSleepMin: number; redSleepBelowMin: number; greenHrvMs: number; redHrvBelowMs: number; hrvDropTolerancePct: number };
  validation: { caloriesMax: number; sleepMinMinutes: number; sleepMaxMinutes: number; weightSwingKg: number; hrvMin: number; hrvMax: number };
  protein: { training: number[]; rest: number[]; pulses: number; leucineG: string };
  windows: Record<'18:6' | '16:8' | 'omad', { start: string; end: string }>;
  fasting: { targetHours: number; maxHours: number; electrolyteAfterHours: number };
  caffeineCutoff: string;
  mealSequence: string[];
  refeed: { priming: string; firstMeal: string; avoid: string[] };
  dailyTargets: { label: string; value: string }[];
  schedule: Slot[];
  sessions: Record<SessionKey, Session>;
  rehab: { lowerActivity: string; upperActivity: string; reminders: string[] };
}

export interface SupplementItem { id: string; name: string; dose: string; modes: DayMode[]; enabled?: boolean; highSweat?: boolean; caffeine?: boolean }
export interface SupplementBlock { id: string; time: string; title: string; note: string; trainingOnly?: boolean; items: SupplementItem[] }
export interface Supplements { blocks: SupplementBlock[] }

export interface DietBreakEvent { id: string; start: string; days: number; reason: string; cancelled?: boolean }

/** Weekday 0 is Monday. */
export interface EatingTimes {
  /** Usual first meal. The window length follows the fasting pattern. */
  usual: string;
  days: Partial<Record<number, { first?: string; last?: string; off?: boolean }>>;
  /** One-off changes and what happened, by date. `ate` and `done` are actual first and last meals. */
  log: Record<string, { first?: string; last?: string; off?: boolean; ate?: string; done?: string }>;
}

export interface AppState {
  /** Undefined until the person has said when they eat. */
  eating?: EatingTimes;
  /** undefined: not asked yet. null: skipped. */
  profile?: Profile | null;
  /** Device readings, supplements and other athlete tracking. Undefined means on, for installs that predate it. */
  extras?: boolean;
  programmeStart: string;
  rehabLower: boolean;
  rehabUpper: boolean;
  /** Sore joints. Undefined on installs that only had the lower and upper switches. */
  sore?: string[];
  injuries?: Injury[];
  events?: PlannedEvent[];
  /** Steps a day the person is aiming for. Undefined until they choose. */
  stepGoal?: number;
  /** Minutes of sleep aimed for each night. */
  sleepGoal?: number;
  dietBreaks: DietBreakEvent[];
  triggered: string[];
  extraDeloadWeeks: string[]; // Monday dates of manually added deload weeks
  activeFast: { startedAt: string; targetHours: number } | null;
  lastFast: { startedAt: string; endedAt: string } | null;
  lastBackup: string | null;
}

/** Answers from onboarding. Stored only on the device. */
export interface Profile {
  name?: string;
  sex: 'female' | 'male' | 'unsaid';
  age: number;
  heightCm: number;
  weightKg: number;
  goal: 'lose' | 'muscle' | 'strength' | 'endurance' | 'fitness' | 'health';
  targetKg?: number;
  pace: number;
  dayJob: 'seated' | 'onFeet' | 'physical';
  sessions: number;
  minutes: number;
  experience: 'new' | 'regular' | 'experienced';
  eating: 'open' | '16:8' | '18:6' | 'programme';
  allergens: string[];
  diet?: 'vegetarian' | 'vegan';
  health: string[];
  bedtime: string;
  sleep?: SleepHabits;
  /** A daily calorie figure the person has set themselves. */
  kcalTarget?: number;
}

export interface FoodEntry {
  /** Things on your watch lists that this appeared to contain when it was added. */
  check?: string[];
  id: string;
  name: string;
  source: 'barcode' | 'photo' | 'manual';
  grams?: number;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  sugar?: number;
  fibre?: number;
  satFat?: number;
  salt?: number;
}

export interface Daily {
  date: string;
  /** Said to be resting on a rest day. */
  rested?: boolean;
  /** Invented by the Dev tools to try out reports. */
  sample?: boolean;
  /** Water drunk, in millilitres. */
  water?: number;
  foods?: FoodEntry[];
  workout?: WorkoutExercise[];
  /** 1 (really low) to 5 (great). */
  mood?: number;
  journal?: string;
  hrv?: number;
  sleepMin?: number;
  sleepScore?: number;
  rhr?: number;
  lumen?: number;
  symptoms?: string[];
  intensity?: Intensity | 'none';
  sessionType?: SessionKey;
  maxHr?: number;
  saunaMin?: number;
  remSleepMin?: number;
  deepSleepMin?: number;
  restfulSleepMin?: number;
  /** Set when the night's sleep was synced, so a later sync may update it. */
  sleepFrom?: 'google';
  /** The night stage by stage, for the sleep graph. Only synced nights have it. */
  sleepTrack?: SleepTrack;
  /** Set when HRV was synced, so a later sync may update it. */
  hrvFrom?: 'google';
  steps?: number;
  /** Energy burned in the day: everything, and the part that came from moving about. */
  burnKcal?: number;
  activeKcal?: number;
  /** Readiness or charge score from a wearable, 0 to 100 (Amazfit calls it HybridCharge). */
  charge?: number;
  pulsio?: boolean;
  adherence?: 'Yes' | 'Kinda' | 'No';
  calories?: number;
  proteinG?: number;
  highSweat?: boolean;
  notes?: string;
  taken?: string[];
}

export type Stage = 'awake' | 'rem' | 'light' | 'deep';
/** `start` is the time on the wearer's clock, "23:40". Each span is a stage, minutes after the start and minutes long. */
export interface SleepTrack { start: string; minutes: number; spans: [stage: Stage, at: number, length: number][] }

export type Device = 'Hume' | 'BioAge';
export interface Scan {
  date: string;
  sample?: boolean;
  device: Device;
  weightKg?: number;
  bodyFatPct?: number;
  leanMassKg?: number;
  bodyWaterPct?: number;
  visceralFat?: number;
  fatMassKg?: number;
  muscleKg?: number;
  /** Extracellular and intracellular water, in litres. */
  ecwL?: number;
  icwL?: number;
  postVoid: boolean;
  preFluid: boolean;
  /** Clock time of the weigh-in, when it was entered by hand. */
  time?: string;
}

export interface LabMarker { name: string; value: number; unit: string; status?: string; min?: number; max?: number; manualMarkers?: number[]; rangeLabel?: string }
export interface LabPanel { id: string; lab: string; date: string; dateLabel?: string; markers: LabMarker[] }

/** A progress photo. Kept in the local database only, and left out of backups. */
export interface Photo { id: string; date: string; image: Blob; pose?: 'front' | 'side' }

export interface Injury { id: string; area: string; severity: 'niggle' | 'strain' | 'tear'; start: string; end?: string; notes?: string }
export interface PlannedEvent { id: string; date: string; name: string; size: 'small' | 'medium' | 'big' }

export interface WorkoutSet { reps?: number; kg?: number; done?: boolean }
export interface WorkoutExercise {
  id: string;
  name: string;
  kind: 'strength' | 'cardio';
  sets?: WorkoutSet[];
  /** Rest between sets, in seconds. */
  rest?: number;
  minutes?: number;
  distanceKm?: number;
  level?: number;
  kcal?: number;
  /** Set for workouts brought in from a watch, so the same one is not added twice. */
  watchId?: string;
}
