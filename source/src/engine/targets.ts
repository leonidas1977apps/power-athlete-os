// Calorie and nutrient targets from the onboarding answers. Estimates for healthy adults, not clinical advice.
import type { Intensity, Profile } from '../types';
import type { DnaPlan } from './dnaPlan';

export const GOALS = {
  lose: { label: 'Lose fat', blurb: 'Eat a little less than you burn and protect muscle.', protein: 2.0 },
  muscle: { label: 'Build muscle', blurb: 'A small surplus and plenty of protein.', protein: 1.8 },
  strength: { label: 'Get stronger', blurb: 'Fuel heavy lifting with a slight surplus.', protein: 1.8 },
  endurance: { label: 'Build endurance', blurb: 'Keep energy and carbohydrate up for longer efforts.', protein: 1.6 },
  fitness: { label: 'General fitness', blurb: 'Move well and hold your weight steady.', protein: 1.4 },
  health: { label: 'Health and vitality', blurb: 'Balanced eating, more fibre, steady energy.', protein: 1.2 },
} as const;
export type Goal = keyof typeof GOALS;

export const DAY_JOB = {
  seated: { label: 'Mostly sitting', factor: 1.2 },
  onFeet: { label: 'On my feet a lot', factor: 1.35 },
  physical: { label: 'Physical work', factor: 1.5 },
} as const;

/** Extra kilocalories per kg per hour, over and above resting. */
const MET: Record<Intensity, number> = { L: 3, M: 5, H: 7 };
export const PACES = [0.25, 0.5, 0.75] as const; // % of body weight a week
const KCAL_PER_KG = 7700;
export const SUGAR_TOTAL = 90;
export const SUGAR_FREE = 30;
export const FIBRE = 30;
export const SALT = 6;

export interface Guard { noDeficit: boolean; noFasting: boolean; hideNumbers: boolean; reasons: string[] }

/** Answers that change what it is safe to suggest. */
export function guard(p: Profile): Guard {
  const f = p.health;
  // Height and weight can be missing after an eating disorder history.
  const thin = p.weightKg > 0 && p.heightCm > 0 && bmi(p.weightKg, p.heightCm) < 18.5;
  const reasons = [
    p.age < 18 && 'You are under 18, so there is no calorie cut and no fasting.',
    f.includes('pregnant') && 'During pregnancy or breastfeeding there is no calorie cut and no fasting. Ask your midwife or GP about food.',
    f.includes('eating') && 'With a history of an eating disorder, calorie numbers are hidden and there is no cut or fasting. Please involve your clinician.',
    f.includes('diabetes') && 'With diabetes or blood sugar medicine, fasting is off. Agree any diet change with your care team.',
    f.includes('condition') && 'With a heart, kidney or other condition that affects diet, fasting is off. Check these targets with your doctor.',
    thin && 'Your weight is below the healthy range for your height, so there is no calorie cut or fasting.',
  ].filter((x): x is string => !!x);
  const under = p.age < 18 || thin;
  return {
    noDeficit: under || f.includes('pregnant') || f.includes('eating'),
    noFasting: under || f.some((x) => ['pregnant', 'eating', 'diabetes', 'condition'].includes(x)),
    hideNumbers: f.includes('eating'),
    reasons,
  };
}

/** After an eating disorder history, figures, streaks and weigh-in prompts stay out of sight. */
export const hidesNumbers = (p?: Profile | null) => !!p && guard(p).hideNumbers;

/** Saunas and recovery devices are never suggested under 18, in pregnancy or with a medical condition. */
export const heatOk = (p?: Profile | null) => !p || (p.age >= 18 && !p.health.some((h) => ['pregnant', 'condition', 'diabetes'].includes(h)));
/** Only what the person has added themselves. */
export const recoveryReminders = (reminders: string[], p?: Profile | null) => (heatOk(p) ? reminders : []);

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const minHealthyKg = (cm: number) => Math.ceil(18.5 * (cm / 100) ** 2);

/** Mifflin-St Jeor resting energy. "Rather not say" takes the midpoint of the two formulas. */
export function restingKcal(p: Profile, kg = p.weightKg) {
  const sex = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  return 10 * kg + 6.25 * p.heightCm - 5 * p.age + sex;
}

export const sessionKcal = (kg: number, minutes: number, i: Intensity) => MET[i] * kg * (minutes / 60);

export interface Targets {
  kcal: number; protein: number; carbs: number; fat: number; satFat: number; fibre: number; sugar: number; salt: number;
  resting: number; daily: number; exercise: number; adjustment: number; burn: number; floored: boolean;
}

export interface DayContext {
  kg?: number;
  /** What was logged for the day; undefined means nothing yet, so the weekly average is used. */
  trained?: Intensity | 'none';
  /** A diet break or easy period: eat at maintenance. */
  maintenance?: boolean;
  /** A strain or tear is healing: any cut is halved. */
  healing?: boolean;
  /** Calories to ease off today after a recent event. */
  trim?: number;
  /** Worked out from the day's recorded workouts; replaces the estimate. */
  workoutKcal?: number;
  /** Limits a DNA report names, for people it is safe to apply them to. */
  shares?: Pick<DnaPlan, 'carbs' | 'satFat' | 'salt'>;
}

export function targets(p: Profile, { kg = p.weightKg, trained, maintenance, healing, trim = 0, workoutKcal, shares = {} }: DayContext = {}): Targets {
  const resting = restingKcal(p, kg);
  const daily = resting * (DAY_JOB[p.dayJob].factor - 1);
  const exercise = workoutKcal != null ? workoutKcal : trained === 'none' ? 0 : trained ? sessionKcal(kg, p.minutes, trained) : (p.sessions * sessionKcal(kg, p.minutes, 'M')) / 7;
  const burn = resting + daily + exercise;

  const g = guard(p);
  const goal: Goal = g.noDeficit && p.goal === 'lose' ? 'health' : p.goal;
  let adjustment = 0;
  if (!maintenance) {
    if (goal === 'lose') adjustment = -Math.min((p.pace / 100) * kg * KCAL_PER_KG / 7, burn * 0.25);
    if (goal === 'muscle') adjustment = burn * 0.08;
    if (goal === 'strength') adjustment = burn * 0.05;
    if (healing && adjustment < 0) adjustment /= 2;
  }
  const floor = p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350;
  let floored = adjustment < 0 && burn + adjustment < floor;
  let kcal = Math.round((floored ? Math.min(floor, burn) : burn + adjustment) / 10) * 10;
  if (p.kcalTarget && !maintenance) {
    // Their own figure wins, but never below the floor, or below what they burn where a cut is unsafe.
    const lowest = g.noDeficit ? Math.round(burn / 10) * 10 : floor;
    floored = p.kcalTarget < lowest;
    kcal = Math.max(p.kcalTarget, lowest);
    adjustment = kcal - burn;
  } else if (floored) adjustment = kcal - burn;

  // Evening out after an event never applies while healing, on a break or where a cut is unsafe.
  if (trim > 0 && !maintenance && !healing && !g.noDeficit && (goal === 'lose' || goal === 'fitness' || goal === 'health')) {
    const eased = Math.max(Math.min(kcal, floor), kcal - trim);
    adjustment -= kcal - eased;
    kcal = eased;
  }

  // Protein per kg is taken on a weight no higher than BMI 27, so it stays sensible for heavier people.
  const reference = Math.min(kg, 27 * (p.heightCm / 100) ** 2);
  const protein = Math.round((reference * Math.max(goal === 'lose' && p.experience !== 'experienced' ? 1.6 : GOALS[goal].protein, p.age >= 65 ? 1.4 : 0)) / 5) * 5;
  let fat = Math.round((kcal * 0.3) / 9);
  let carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  // A carbohydrate cap moves the difference to fat, so the day's energy stays the same.
  const cap = shares.carbs ? Math.round((kcal * shares.carbs.pct) / 400) : carbs;
  if (carbs > cap) {
    fat += Math.round(((carbs - cap) * 4) / 9);
    carbs = cap;
  }
  return {
    kcal, protein, carbs, fat,
    satFat: shares.satFat ? Math.round((kcal * shares.satFat.pct) / 900) : p.sex === 'male' ? 30 : p.sex === 'female' ? 20 : 25,
    fibre: FIBRE, sugar: SUGAR_TOTAL, salt: shares.salt ? Math.min(SALT, shares.salt.grams) : SALT,
    resting: Math.round(resting), daily: Math.round(daily), exercise: Math.round(exercise),
    adjustment: Math.round(adjustment), burn: Math.round(burn), floored,
  };
}

/** Caffeine cut-off eight hours before bed, whenever that is. */
export function caffeineCutoff(bedtime: string) {
  const [h, m = '00'] = bedtime.split(':');
  return `${String((Number(h) + 16) % 24).padStart(2, '0')}:${m}`;
}

/** Milliseconds of caffeine time left, judged against the next sleep so night shifts work too. */
export function caffeineLeft(now: Date, cutoff: string, bedtime?: string) {
  const at = (base: Date, time: string, days = 0) => {
    const [h, m] = time.split(':').map(Number);
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d;
  };
  if (!bedtime) return at(now, cutoff).getTime() - now.getTime();
  // The sleep we are heading for, counting the four hours after bedtime as still part of it.
  const bed = [-1, 0, 1, 2].map((n) => at(now, bedtime, n)).find((b) => now.getTime() < b.getTime() + 4 * 3_600_000)!;
  let cut = at(bed, cutoff);
  if (cut > bed) cut = at(bed, cutoff, -1);
  return cut.getTime() - now.getTime();
}

/** People who sleep through the day start their "today" when they go to sleep, not at midnight. */
export function dayStartHour(bedtime?: string) {
  const h = Number(bedtime?.split(':')[0]);
  return h >= 4 && h < 17 ? h : 0;
}

const PATTERNS = [[], [2], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
/** Well-spread weekdays for a number of sessions. 0 is Monday. */
export const usualDays = (sessions: number) => PATTERNS[Math.min(7, Math.max(0, Math.round(sessions)))];

/** A fortnight that matches how often the person wants to train, on the days they chose. */
export function buildSchedule(p: Profile, nutrition: 'open' | '16:8' | '18:6', days = usualDays(p.sessions)) {
  const rota = p.goal === 'endurance' ? ['zone2', 'A', 'intervals', 'zone2', 'B'] : p.goal === 'health' || p.goal === 'fitness' ? ['A', 'zone2', 'B', 'zone2', 'C'] : ['A', 'B', 'C'];
  let n = 0;
  return Array.from({ length: 14 }, (_, i) => {
    const trains = days.includes(i % 7);
    const session = trains ? rota[n++ % rota.length] : 'rest';
    return { day: i + 1, session, intensity: (trains && session !== 'zone2' ? 'M' : 'L') as Intensity, nutrition };
  });
}
