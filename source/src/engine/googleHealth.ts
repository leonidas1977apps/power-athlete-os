// Turns Google Health records into workouts and nights of sleep.
import { make, type Imported } from './watch';
import type { Daily } from '../types';

interface Civil { date?: { year?: number; month?: number; day?: number }; time?: { hours?: number; minutes?: number; seconds?: number } }
export interface HealthPoint {
  exercise?: {
    displayName?: string;
    exerciseType?: string;
    activeDuration?: string;
    interval?: { startTime?: string; endTime?: string; civilStartTime?: Civil };
    metricsSummary?: { caloriesKcal?: number; distanceMillimeters?: number };
  };
}

const two = (n = 0) => String(n).padStart(2, '0');

/** The time on the wearer's own clock, as "2026-12-30 07:15:00". */
function startOf(interval: NonNullable<HealthPoint['exercise']>['interval']): string | undefined {
  const c = interval?.civilStartTime;
  if (c?.date?.year) return `${c.date.year}-${two(c.date.month)}-${two(c.date.day)} ${two(c.time?.hours)}:${two(c.time?.minutes)}:${two(c.time?.seconds)}`;
  if (!interval?.startTime) return;
  const d = new Date(interval.startTime);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

const typeName = (type = '') => {
  const words = type === 'EXERCISE_TYPE_UNSPECIFIED' ? '' : type.toLowerCase().replace(/_/g, ' ');
  return words ? words[0].toUpperCase() + words.slice(1) : 'Workout';
};

export function googleWorkouts(points: HealthPoint[]): Imported[] {
  return points.flatMap(({ exercise: e }) => {
    const start = e && startOf(e.interval);
    if (!e || !start) return [];
    // Active time leaves out pauses; the whole span is the fallback.
    const seconds = parseFloat(e.activeDuration ?? '') || (e.interval?.startTime && e.interval.endTime ? (Date.parse(e.interval.endTime) - Date.parse(e.interval.startTime)) / 1000 : 0);
    return [make(e.displayName || typeName(e.exerciseType), start, seconds / 60, (e.metricsSummary?.distanceMillimeters ?? 0) / 1_000_000, e.metricsSummary?.caloriesKcal ?? 0)];
  });
}

export interface SleepPoint {
  sleep?: {
    interval?: { endTime?: string; endUtcOffset?: string; civilEndTime?: Civil };
    metadata?: { nap?: boolean; mainSleep?: boolean };
    summary?: { minutesAsleep?: string | number; stagesSummary?: { type?: string; minutes?: string | number }[] };
  };
}
export interface Night { date: string; sleepMin: number; remSleepMin?: number; deepSleepMin?: number }

/** The day someone woke, by their own clock, which is the day a night's sleep is logged against. */
function wokeOn(interval: NonNullable<SleepPoint['sleep']>['interval']): string | undefined {
  const c = interval?.civilEndTime?.date;
  if (c?.year) return `${c.year}-${two(c.month)}-${two(c.day)}`;
  if (!interval?.endTime) return;
  if (interval.endUtcOffset) return new Date(Date.parse(interval.endTime) + parseFloat(interval.endUtcOffset) * 1000).toISOString().slice(0, 10);
  const d = new Date(interval.endTime);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** One night for each day. Naps are left out; where there are several records, the main one wins, then the longest. */
export function googleNights(points: SleepPoint[]): Night[] {
  const best = new Map<string, { night: Night; main: boolean }>();
  for (const { sleep: s } of points) {
    const date = s && wokeOn(s.interval);
    const sleepMin = Number(s?.summary?.minutesAsleep);
    if (!s || !date || !(sleepMin > 0) || s.metadata?.nap) continue;
    const stage = (type: string) => Number(s.summary?.stagesSummary?.find((x) => x.type === type)?.minutes) || undefined;
    const found = { night: JSON.parse(JSON.stringify({ date, sleepMin, remSleepMin: stage('REM'), deepSleepMin: stage('DEEP') })) as Night, main: !!s.metadata?.mainSleep };
    const held = best.get(date);
    if (!held || (found.main && !held.main) || (found.main === held.main && sleepMin > held.night.sleepMin)) best.set(date, found);
  }
  return [...best.values()].map((b) => b.night).sort((a, b) => a.date.localeCompare(b.date));
}

/** What to write for each night. Sleep typed in by hand is never replaced; an earlier import is brought up to date. */
export function sleepPatches(nights: Night[], daily: Daily[]): { date: string; patch: Partial<Daily> }[] {
  return nights.flatMap(({ date, ...n }) => {
    const d = daily.find((x) => x.date === date);
    const typed = d && d.sleepFrom !== 'google' && (d.sleepMin != null || d.remSleepMin != null || d.deepSleepMin != null);
    const same = d?.sleepMin === n.sleepMin && d?.remSleepMin === n.remSleepMin && d?.deepSleepMin === n.deepSleepMin;
    return typed || same ? [] : [{ date, patch: { sleepMin: n.sleepMin, remSleepMin: n.remSleepMin, deepSleepMin: n.deepSleepMin, sleepFrom: 'google' as const } }];
  });
}
