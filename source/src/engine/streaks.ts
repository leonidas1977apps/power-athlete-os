// Streaks reward turning up and writing things down. Any entry keeps the streak; the medal says how much of the day is in.
import type { AppState, Daily, Protocol, Scan, Supplements } from '../types';
import { addDays, mondayOf } from './dates';
import { performed } from './workout';
import { entered } from './entered';
import { dayPlan } from './plan';
import { guard } from './targets';
import { supplementCards } from './supplements';

export type Medal = 'bronze' | 'silver' | 'gold' | 'diamond';
export const MEDALS: { value: Medal; label: string; rule: string }[] = [
  { value: 'bronze', label: 'Bronze', rule: 'Something entered' },
  { value: 'silver', label: 'Silver', rule: 'About half' },
  { value: 'gold', label: 'Gold', rule: 'Nearly everything' },
  { value: 'diamond', label: 'Diamond', rule: 'Everything' },
];
export type GoalKey = 'mood' | 'body' | 'food' | 'water' | 'training' | 'rest' | 'supplements';
export interface DayGoal { key: GoalKey; label: string; done: boolean; hint?: string }

export interface StreakData { daily: Daily[]; scans: Scan[]; state: AppState; protocol: Protocol; supplements: Supplements; waterGoal: number; today: string }

const hasEntry = (log: Daily | undefined, weighed: boolean) => weighed || entered(log);

export function dayGoals(date: string, { daily, scans, state, protocol, supplements, waterGoal, today }: StreakData): DayGoal[] {
  const log = daily.find((d) => d.date === date);
  const plan = dayPlan(date, { state, protocol, today });
  const weighed = scans.some((s) => s.date === date && s.weightKg != null);
  const water = log?.water ?? 0;
  const moved = !!log?.workout?.some(performed) || (!!log?.intensity && log.intensity !== 'none');
  const goals: DayGoal[] = [
    { key: 'mood', label: 'How you feel', done: log?.mood != null },
    { key: 'body', label: 'Weight or sleep', done: weighed || log?.sleepMin != null || log?.sleepScore != null || log?.hrv != null },
    { key: 'food', label: 'Food', done: !!log?.foods?.length || log?.calories != null },
    { key: 'water', label: 'Water', done: water >= waterGoal, hint: `${water.toLocaleString('en-GB')} of ${waterGoal.toLocaleString('en-GB')} ml` },
    plan.trainingDay
      ? { key: 'training', label: 'Training', done: moved }
      // Rest is a goal of its own. Light movement still counts; a hard session does not.
      : { key: 'rest', label: 'Rest day', done: log?.intensity !== 'H' && (!!log?.rested || log?.intensity === 'none' || moved), hint: log?.intensity === 'H' ? 'A hard session is not rest' : 'Light activity counts' },
  ];
  // The supplement card is withheld after a health answer, so it cannot be a goal either.
  if (state.extras !== false && !(state.profile && guard(state.profile).reasons.length)) {
    const due = supplementCards(supplements, plan.mode, plan.trainingDay, !!log?.highSweat).flatMap((b) => b.items.map((i) => i.id));
    const taken = due.filter((id) => log?.taken?.includes(id)).length;
    if (due.length) goals.push({ key: 'supplements', label: 'Supplements', done: taken === due.length, hint: `${taken} of ${due.length}` });
  }
  return goals;
}

export function medalFor(done: number, total: number, entered: boolean): Medal | null {
  if (!entered) return null;
  const share = done / Math.max(1, total);
  return share >= 1 ? 'diamond' : share >= 0.7 ? 'gold' : share >= 0.45 ? 'silver' : 'bronze';
}

export function scoreDay(date: string, data: StreakData) {
  const goals = dayGoals(date, data);
  const any = hasEntry(data.daily.find((d) => d.date === date), data.scans.some((s) => s.date === date && s.weightKg != null));
  const done = goals.filter((g) => g.done).length;
  return { date, goals, done, medal: medalFor(done, goals.length, any) };
}

/** Days in a row with something entered. An empty today does not break it until the day is over. */
export function currentStreak({ daily, scans, today }: Pick<StreakData, 'daily' | 'scans' | 'today'>): number {
  const days = new Set([...daily.filter(entered).map((d) => d.date), ...scans.filter((s) => s.weightKg != null).map((s) => s.date)]);
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

export const weekOf = (date: string) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i));
