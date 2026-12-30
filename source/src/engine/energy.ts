// Calories burned by the workouts recorded on a day.
import type { Intensity, Profile, WorkoutExercise } from '../types';
import { sessionKcal } from './targets';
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
