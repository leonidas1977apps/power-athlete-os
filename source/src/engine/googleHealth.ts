// Turns Google Health records into workouts, nights of sleep, and the day's steps, energy and HRV.
import { make, type Imported } from './watch';
import type { Daily, SleepTrack, Stage } from '../types';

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
    interval?: { startTime?: string; startUtcOffset?: string; civilStartTime?: Civil; endTime?: string; endUtcOffset?: string; civilEndTime?: Civil };
    stages?: { startTime?: string; endTime?: string; type?: string }[];
    metadata?: { nap?: boolean; mainSleep?: boolean };
    summary?: { minutesAsleep?: string | number; stagesSummary?: { type?: string; minutes?: string | number }[] };
  };
}
export interface Night { date: string; sleepMin: number; remSleepMin?: number; deepSleepMin?: number; sleepTrack?: SleepTrack }

const STAGE: Record<string, Stage> = { AWAKE: 'awake', REM: 'rem', LIGHT: 'light', DEEP: 'deep' };

/** The stage-by-stage timeline. Older-style records that only say asleep or restless have none. */
export function sleepTrack(s: NonNullable<SleepPoint['sleep']>): SleepTrack | undefined {
  const i = s.interval;
  const from = Date.parse(i?.startTime ?? ''), to = Date.parse(i?.endTime ?? '');
  if (!(to > from) || !s.stages?.length || s.stages.some((x) => !STAGE[x.type ?? ''])) return;
  const at = (time?: string) => Math.round((Math.min(to, Math.max(from, Date.parse(time ?? ''))) - from) / 60_000);
  const spans: SleepTrack['spans'] = [];
  for (const x of [...s.stages].sort((a, b) => Date.parse(a.startTime ?? '') - Date.parse(b.startTime ?? ''))) {
    const stage = STAGE[x.type!], begin = at(x.startTime), length = at(x.endTime) - begin;
    if (!(length > 0)) continue;
    const last = spans.at(-1);
    if (last && last[0] === stage && last[1] + last[2] >= begin) last[2] = begin + length - last[1];
    else spans.push([stage, begin, length]);
  }
  if (!spans.length) return;
  // The time on the wearer's own clock.
  const c = i!.civilStartTime?.time;
  const local = i!.startUtcOffset ? new Date(from + parseFloat(i!.startUtcOffset) * 1000).toISOString().slice(11, 16) : `${two(new Date(from).getHours())}:${two(new Date(from).getMinutes())}`;
  return { start: c ? `${two(c.hours)}:${two(c.minutes)}` : local, minutes: at(i!.endTime), spans };
}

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
    const found = { night: JSON.parse(JSON.stringify({ date, sleepMin, remSleepMin: stage('REM'), deepSleepMin: stage('DEEP'), sleepTrack: sleepTrack(s) })) as Night, main: !!s.metadata?.mainSleep };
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
    const same = d?.sleepMin === n.sleepMin && d?.remSleepMin === n.remSleepMin && d?.deepSleepMin === n.deepSleepMin && JSON.stringify(d?.sleepTrack) === JSON.stringify(n.sleepTrack);
    return typed || same ? [] : [{ date, patch: { sleepMin: n.sleepMin, remSleepMin: n.remSleepMin, deepSleepMin: n.deepSleepMin, sleepTrack: n.sleepTrack, sleepFrom: 'google' as const } }];
  });
}

interface CivilDate { year?: number; month?: number; day?: number }
const dateOf = (d?: CivilDate) => (d?.year ? `${d.year}-${two(d.month)}-${two(d.day)}` : undefined);

export interface RollPoint {
  civilStartTime?: { date?: CivilDate };
  steps?: { countSum?: string | number };
  totalCalories?: { kcalSum?: number };
  activeEnergyBurned?: { kcalSum?: number };
}
export interface Active { date: string; steps?: number; burnKcal?: number; activeKcal?: number }

/** Daily totals of steps and energy, brought together by date. */
export function googleActivity(steps: RollPoint[], total: RollPoint[], active: RollPoint[]): Active[] {
  const days = new Map<string, Active>();
  const take = (points: RollPoint[], key: keyof Omit<Active, 'date'>, read: (p: RollPoint) => unknown) => {
    for (const p of points) {
      const date = dateOf(p.civilStartTime?.date);
      const value = Math.round(Number(read(p)));
      if (date && value > 0) days.set(date, { ...days.get(date), date, [key]: value });
    }
  };
  take(steps, 'steps', (p) => p.steps?.countSum);
  take(total, 'burnKcal', (p) => p.totalCalories?.kcalSum);
  take(active, 'activeKcal', (p) => p.activeEnergyBurned?.kcalSum);
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface HrvPoint { dailyHeartRateVariability?: { date?: CivilDate; averageHeartRateVariabilityMilliseconds?: number } }

export function googleHrv(points: HrvPoint[]): { date: string; hrv: number }[] {
  return points.flatMap(({ dailyHeartRateVariability: h }) => {
    const date = dateOf(h?.date);
    const hrv = Math.round(Number(h?.averageHeartRateVariabilityMilliseconds));
    return date && hrv > 0 ? [{ date, hrv }] : [];
  });
}

/** Everything a sync changes, day by day. Sleep and HRV typed in by hand are never replaced. */
export function dayPatches(found: { nights: Night[]; activity: Active[]; hrv: { date: string; hrv: number }[] }, daily: Daily[]) {
  const days = new Map<string, Partial<Daily>>();
  const add = (date: string, patch: Partial<Daily>) => days.set(date, { ...days.get(date), ...patch });
  const slept = sleepPatches(found.nights, daily);
  for (const { date, patch } of slept) add(date, patch);
  for (const { date, ...a } of found.activity) {
    const d = daily.find((x) => x.date === date);
    if (Object.entries(a).some(([k, v]) => d?.[k as keyof Daily] !== v)) add(date, a);
  }
  for (const { date, hrv } of found.hrv) {
    const d = daily.find((x) => x.date === date);
    if ((d?.hrv == null || d.hrvFrom === 'google') && d?.hrv !== hrv) add(date, { hrv, hrvFrom: 'google' });
  }
  return { days: [...days].map(([date, patch]) => ({ date, patch })), nights: slept.length };
}
