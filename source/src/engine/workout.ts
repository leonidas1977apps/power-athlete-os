// The maths behind the workout tracker: suggestions, last time and totals.
import type { Daily, WorkoutExercise, WorkoutSet } from '../types';
import type { Suggestion } from '../content/exercises';

const key = (s: string) => s.trim().toLowerCase();

/** A set with a figure in it, as opposed to an empty row waiting to be filled. */
export const filled = (s: WorkoutSet) => s.reps != null || s.kg != null;
/** Something was actually done: a filled set, or any cardio figure or watch record. */
export const performed = (e: WorkoutExercise) => !!e.sets?.some(filled) || e.minutes != null || e.distanceKm != null || e.kcal != null;

/** What gets saved: rows of sets left empty are dropped. */
export const tidy = (e: WorkoutExercise): WorkoutExercise => (e.sets ? { ...e, sets: e.sets.filter(filled) } : e);

export const matches = (a: string, b: string) => key(a) === key(b);

/** What to offer while someone types. Their own exercises come first, then names that start with the text. */
export function suggest(query: string, daily: Daily[], library: Suggestion[], most = 6): Suggestion[] {
  const mine = [...daily].reverse().flatMap((d) => d.workout ?? []).map(({ name, kind }) => ({ name, kind }));
  const all = [...new Map([...library, ...mine].map((e) => [key(e.name), e])).values()];
  const own = new Set(mine.map((e) => key(e.name)));
  const q = key(query);
  if (!q) return [...new Map(mine.map((e) => [key(e.name), e])).values()].slice(0, most);
  const rank = (e: Suggestion) => (own.has(key(e.name)) ? 0 : 2) + (key(e.name).startsWith(q) ? 0 : 1);
  return all.filter((e) => q.split(/\s+/).every((w) => key(e.name).includes(w))).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, most);
}

/** The most recent earlier entry for an exercise. */
export function lastTime(name: string, daily: Daily[], before: string): { date: string; entry: WorkoutExercise } | undefined {
  for (let i = daily.length - 1; i >= 0; i--) {
    if (daily[i].date >= before) continue;
    const entry = daily[i].workout?.find((e) => key(e.name) === key(name) && performed(e));
    if (entry) return { date: daily[i].date, entry };
  }
}

export function describe(e: WorkoutExercise): string {
  if (e.kind === 'strength') {
    const sets = (e.sets ?? []).filter(filled).map((s) => `${s.reps ?? '?'}${s.kg ? ` @ ${s.kg} kg` : ''}`).join(', ');
    return [sets, e.rest && `${e.rest} s rest`, e.minutes && `${e.minutes} min`, e.kcal && `${e.kcal} kcal`].filter(Boolean).join(' · ');
  }
  return [e.minutes && `${e.minutes} min`, e.distanceKm && `${e.distanceKm} km`, e.level && `level ${e.level}`, e.kcal && `${e.kcal} kcal`].filter(Boolean).join(' · ');
}

export function workoutTotals(list: WorkoutExercise[] = []) {
  const sum = (f: (e: WorkoutExercise) => number) => Math.round(list.reduce((n, e) => n + f(e), 0) * 10) / 10;
  return {
    sets: sum((e) => e.sets?.filter(filled).length ?? 0),
    volumeKg: sum((e) => (e.sets ?? []).reduce((n, s) => n + (s.reps ?? 0) * (s.kg ?? 0), 0)),
    minutes: sum((e) => e.minutes ?? 0),
    distanceKm: sum((e) => e.distanceKm ?? 0),
    kcal: sum((e) => e.kcal ?? 0),
  };
}

/** Every day with a workout, newest first. `find` narrows it to exercises whose name contains the text. */
export function history(daily: Daily[], find = ''): { date: string; list: WorkoutExercise[] }[] {
  const q = key(find);
  return daily
    .map((d) => ({ date: d.date, list: (d.workout ?? []).filter((e) => key(e.name).includes(q)) }))
    .filter((d) => d.list.length)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** The heaviest set ever recorded for an exercise. */
export function bestKg(daily: Daily[], name: string): number {
  return Math.max(0, ...daily.flatMap((d) => d.workout ?? []).filter((e) => matches(e.name, name)).flatMap((e) => (e.sets ?? []).map((s) => s.kg ?? 0)));
}
