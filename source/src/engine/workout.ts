// The maths behind the workout tracker: suggestions, last time and totals.
import type { Daily, WorkoutExercise } from '../types';
import type { Suggestion } from '../content/exercises';

const key = (s: string) => s.trim().toLowerCase();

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
    const entry = daily[i].workout?.find((e) => key(e.name) === key(name));
    if (entry) return { date: daily[i].date, entry };
  }
}

export function describe(e: WorkoutExercise): string {
  if (e.kind === 'strength') {
    const sets = (e.sets ?? []).map((s) => `${s.reps ?? '?'}${s.kg ? ` @ ${s.kg} kg` : ''}`).join(', ');
    return [sets, e.rest && `${e.rest} s rest`].filter(Boolean).join(' · ');
  }
  return [e.minutes && `${e.minutes} min`, e.distanceKm && `${e.distanceKm} km`, e.level && `level ${e.level}`, e.kcal && `${e.kcal} kcal`].filter(Boolean).join(' · ');
}

export function workoutTotals(list: WorkoutExercise[] = []) {
  const sum = (f: (e: WorkoutExercise) => number) => Math.round(list.reduce((n, e) => n + f(e), 0) * 10) / 10;
  return {
    sets: sum((e) => e.sets?.length ?? 0),
    volumeKg: sum((e) => (e.sets ?? []).reduce((n, s) => n + (s.reps ?? 0) * (s.kg ?? 0), 0)),
    minutes: sum((e) => e.minutes ?? 0),
    distanceKm: sum((e) => e.distanceKm ?? 0),
    kcal: sum((e) => e.kcal ?? 0),
  };
}
