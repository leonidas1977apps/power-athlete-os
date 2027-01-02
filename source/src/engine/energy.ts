// Calories burned by the workouts recorded on a day.
import type { Intensity, Profile, WorkoutExercise } from '../types';
import { sessionKcal, targets } from './targets';
import { dayPlan, type PlanInput } from './plan';
import { movingAverage } from './trends';
import type { Daily, Scan } from '../types';
import { filled, performed } from './workout';

export interface Burn { kcal: number; from: 'recorded' | 'estimated' }

/** Undefined when nothing recorded can be counted, so the usual estimate applies. */
export function workoutBurn(list: WorkoutExercise[] = [], p: Profile, kg: number, logged?: Intensity | 'none'): Burn | undefined {
  const done = list.filter(performed);
  const intensity: Intensity = logged && logged !== 'none' ? logged : 'M';
  let kcal = 0;
  let estimated = false;
  for (const e of done) {
    if (e.kcal != null) kcal += e.kcal;
    else if (e.minutes != null) {
      kcal += sessionKcal(kg, e.minutes, intensity);
      estimated = true;
    }
  }
  // Sets typed in by hand carry no time or calories: count one session, unless the gym time is already recorded.
  const gymRecorded = done.some((e) => e.kind === 'strength' && (e.kcal != null || e.minutes != null));
  if (!gymRecorded && done.some((e) => e.kind === 'strength' && e.sets?.some(filled))) {
    kcal += sessionKcal(kg, p.minutes, intensity);
    estimated = true;
  }
  return kcal > 0 ? { kcal: Math.round(kcal), from: estimated ? 'estimated' : 'recorded' } : undefined;
}

/** What the plan expects to be burned on a day: rest and daily life, plus that day's planned session unless it was marked as rest. */
export function plannedBurn(date: string, input: PlanInput & { daily: Daily[]; scans: Scan[] }): number | undefined {
  const p = input.state.profile;
  if (!p) return undefined;
  const plan = dayPlan(date, input);
  const weights = input.scans.filter((s) => s.device === 'Hume' && s.weightKg != null).map((s) => ({ date: s.date, value: s.weightKg! }));
  const log = input.daily.find((d) => d.date === date);
  const resting = !plan.trainingDay || (!!log?.rested && !log.workout?.length);
  return targets(p, { kg: movingAverage(weights, date) ?? p.weightKg, trained: resting ? 'none' : plan.intensity }).burn;
}
