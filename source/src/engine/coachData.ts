// The detail the coach needs to talk about a particular day: what was actually done, not only the totals.
import { addDays } from './dates';
import { totals } from './food';
import { describe, performed } from './workout';
import type { Daily, Scan } from '../types';

/** Exercise names and figures, one line each. Calories are left off for anyone figures are hidden from. */
const exercises = (d: Daily | undefined, hidden: boolean) =>
  (d?.workout ?? []).filter(performed).map((e) => `${e.name}: ${describe(hidden ? { ...e, kcal: undefined } : e) || 'recorded'}`);

export function dayDetailFor(d: Daily | undefined, hidden: boolean) {
  const food = !hidden && d?.foods?.length ? totals(d.foods) : undefined;
  return {
    workout: exercises(d, hidden), effort: d?.intensity, restingSaid: d?.rested,
    foodSoFar: food ? { kcal: food.kcal, proteinG: food.protein, carbsG: food.carbs, fatG: food.fat } : undefined,
    waterMl: d?.water, steps: d?.steps,
    activeKcal: hidden ? undefined : d?.activeKcal, burnKcal: hidden ? undefined : d?.burnKcal,
    lastNight: { sleepMin: d?.sleepMin, deepMin: d?.deepSleepMin, remMin: d?.remSleepMin, score: d?.sleepScore },
    hrvMs: d?.hrv, restingHeartRate: d?.rhr, readinessScore: d?.charge, symptoms: d?.symptoms,
  };
}

/** The last week's training, newest first, only for days with something done. */
export const recentTraining = (daily: Daily[], today: string, hidden: boolean) =>
  daily.filter((d) => d.date >= addDays(today, -7) && d.date < today)
    .map((d) => ({ date: d.date, effort: d.intensity, done: exercises(d, hidden) }))
    .filter((d) => d.done.length || (d.effort && d.effort !== 'none'))
    .reverse();

/** The latest figure from the body scans for each measure. */
export function latestBody(scans: Scan[], today: string) {
  const known = scans.filter((s) => s.date <= today && !s.sample).sort((a, b) => a.date.localeCompare(b.date));
  const last = (k: 'weightKg' | 'bodyFatPct' | 'leanMassKg') => known.filter((s) => s[k] != null).at(-1);
  const out = Object.fromEntries((['weightKg', 'bodyFatPct', 'leanMassKg'] as const).flatMap((k) => { const s = last(k); return s ? [[k, { value: s[k], date: s.date }]] : []; }));
  return Object.keys(out).length ? out : undefined;
}
