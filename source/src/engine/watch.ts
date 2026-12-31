// Reads workouts out of an Apple Health export or a TCX file (fit.ts reads .fit).
import type { WorkoutExercise } from '../types';
import { addDays } from './dates';

export interface Imported { date: string; start: string; entry: Omit<WorkoutExercise, 'id'> }

const attr = (xml: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(xml)?.[1];
const round = (n: number, to = 1) => Math.round(n * to) / to;
const km = (value: number, unit = 'km') => (unit === 'mi' ? value * 1.609344 : unit === 'm' || unit === 'yd' ? (value * (unit === 'yd' ? 0.9144 : 1)) / 1000 : value);
const kilocalories = (value: number, unit = 'kcal') => (unit === 'kJ' ? value / 4.184 : value);

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

export function make(name: string, start: string, minutes: number, distance: number, kcal: number): Imported {
  const strength = /strength|weight/i.test(name);
  return {
    date: start.slice(0, 10),
    start,
    entry: JSON.parse(JSON.stringify({
      name: name.replace(/(Traditional|Functional) Strength Training/, 'Strength training'),
      kind: strength ? 'strength' : 'cardio',
      minutes: round(minutes) || undefined,
      distanceKm: round(distance, 100) || undefined,
      kcal: round(kcal) || undefined,
      watchId: `${start}|${name}`,
    })),
  };
}

/** Watches send "Workout" for a sport they have no name for. */
export const unnamed = (e: { name: string; watchId?: string }) => !!e.watchId && /^workout$/i.test(e.name.trim());
/** Gives those the person's own name for them. The watch id is left alone, so nothing is imported twice. */
export const relabel = <E extends { name: string; watchId?: string }>(e: E, name: string): E => (name.trim() && unnamed(e) ? { ...e, name: name.trim() } : e);

/** An unnamed session with no calories is left-over data rather than training. Judged by what the watch first called it, so renaming does not hide it. */
export const hollow = (e: { watchId?: string; kcal?: number }) => /\|workout$/i.test(e.watchId ?? '') && e.kcal == null;

/** One <Workout> element. Newer exports keep distance and energy in child statistics. */
export function appleWorkout(xml: string): Imported | null {
  const head = xml.slice(0, xml.indexOf('>') + 1);
  const type = attr(head, 'workoutActivityType');
  const start = attr(head, 'startDate');
  if (!type || !start) return null;
  const minutes = Number(attr(head, 'duration') ?? 0) * (attr(head, 'durationUnit') === 'hr' ? 60 : 1);
  const stats = xml.match(/<WorkoutStatistics\s[^>]*>/g) ?? [];
  const stat = (match: string) => stats.find((s) => attr(s, 'type')?.includes(match));
  const far = stat('Distance');
  const energy = stat('ActiveEnergyBurned');
  const distance = far ? km(Number(attr(far, 'sum') ?? 0), attr(far, 'unit')) : km(Number(attr(head, 'totalDistance') ?? 0), attr(head, 'totalDistanceUnit'));
  const kcal = energy ? kilocalories(Number(attr(energy, 'sum') ?? 0), attr(energy, 'unit')) : kilocalories(Number(attr(head, 'totalEnergyBurned') ?? 0), attr(head, 'totalEnergyBurnedUnit'));
  return make(words(type.replace('HKWorkoutActivityType', '')), start, minutes, distance, kcal);
}

/** Takes every complete workout out of a piece of the export and hands back what is left over. */
export function takeWorkouts(buffer: string, found: Imported[]): string {
  let from = 0;
  for (;;) {
    const open = buffer.indexOf('<Workout ', from);
    // Keep a short tail, in case a tag is split between two pieces.
    if (open < 0) return buffer.slice(Math.max(from, buffer.length - 12));
    const gt = buffer.indexOf('>', open);
    if (gt < 0) return buffer.slice(open);
    let end = gt + 1;
    if (buffer[gt - 1] !== '/') {
      const close = buffer.indexOf('</Workout>', gt);
      if (close < 0) return buffer.slice(open);
      end = close + 10;
    }
    const one = appleWorkout(buffer.slice(open, end));
    if (one) found.push(one);
    from = end;
  }
}

/** TCX, as saved by Garmin and many other watch apps. */
export function tcxWorkouts(xml: string): Imported[] {
  return (xml.match(/<Activity\s[\s\S]*?<\/Activity>/g) ?? []).flatMap((a) => {
    const start = /<Id>([^<]+)<\/Id>/.exec(a)?.[1];
    if (!start) return [];
    // Totals sit on each lap; the figures inside track points are running readings.
    const laps = (a.match(/<Lap[\s>][\s\S]*?<\/Lap>/g) ?? []).map((l) => l.replace(/<Track>[\s\S]*?<\/Track>/g, ''));
    const total = (tag: string) => laps.reduce((n, l) => n + Number(new RegExp(`<${tag}>([\\d.]+)</${tag}>`).exec(l)?.[1] ?? 0), 0);
    return [make(attr(a, 'Sport') ?? 'Workout', start, total('TotalTimeSeconds') / 60, total('DistanceMeters') / 1000, total('Calories'))];
  });
}

/** Those from the last 90 days not already on record, newest first. */
export function newWorkouts(found: Imported[], daily: { workout?: { watchId?: string }[] }[], today: string): Imported[] {
  const have = new Set(daily.flatMap((d) => d.workout ?? []).map((e) => e.watchId));
  const started = new Set([...have].map((id) => id?.slice(0, 16)));
  return found.filter((w) => w.date >= addDays(today, -90) && !hollow(w.entry) && !have.has(w.entry.watchId) && !started.has(w.entry.watchId!.slice(0, 16))).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 100);
}
