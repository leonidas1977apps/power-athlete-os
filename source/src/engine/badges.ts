// Badges for turning up and writing things down. Each is dated from the records, so nothing has to be stored.
// None of them rewards eating less.
import type { Daily, Scan } from '../types';
import { addDays } from './dates';
import { entered } from './entered';
import { attendance } from './week';
import type { Journey } from './journey';

export type BadgeKey = 'streak' | 'workouts' | 'month' | 'water' | 'food' | 'steps' | 'sleep' | 'weighIns' | 'weight';

export interface Tier { goal: number; label: string; earned?: string }
export interface Category {
  key: BadgeKey;
  title: string;
  tiers: Tier[];
  /** Where the count stands now, towards the next tier. */
  current: number;
  unit: string;
}

export interface BadgeData { daily: Daily[]; scans: Scan[]; today: string; waterGoal: number; stepGoal: number; sleepGoal: number; journey?: Journey | null }

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** Tiers earned on the date the running count first reached each one. */
function counted(key: BadgeKey, title: string, unit: string, dates: string[], goals: number[], label: (n: number) => string): Category {
  return { key, title, unit, current: dates.length, tiers: goals.map((goal) => ({ goal, label: label(goal), earned: dates[goal - 1] })) };
}

export function badges({ daily, scans, today, waterGoal, stepGoal, sleepGoal, journey }: BadgeData): Category[] {
  const days = daily.filter((d) => d.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const weighed = [...new Set(scans.filter((s) => s.weightKg != null && s.date <= today).map((s) => s.date))].sort();
  const dates = (test: (d: Daily) => unknown) => days.filter(test).map((d) => d.date);

  // Runs of days with something entered.
  const active = [...new Set([...dates(entered), ...weighed])].sort();
  let run = 0, best = 0, last = '';
  const reached = new Map<number, string>();
  const STREAKS = [3, 7, 14, 30, 60, 100, 200, 365];
  for (const date of active) {
    run = last && addDays(last, 1) === date ? run + 1 : 1;
    last = date;
    best = Math.max(best, run);
    if (STREAKS.includes(run) && !reached.has(run)) reached.set(run, date);
  }
  const running = last === today || last === addDays(today, -1) ? run : 0;
  const streak: Category = { key: 'streak', title: 'Streaks', unit: 'days in a row', current: running, tiers: STREAKS.map((goal) => ({ goal, label: `${goal} days in a row`, earned: reached.get(goal) })) };

  // One a day trained, however many activities it was recorded as.
  const sessions = days.flatMap((d) => Array<string>(attendance(d)).fill(d.date));
  const workouts = counted('workouts', 'Workouts', 'sessions', sessions, [1, 10, 25, 50, 100, 200, 500], (n) => (n === 1 ? 'First session' : `${n} sessions`));

  // The fullest calendar month so far.
  const perMonth = new Map<string, string[]>();
  for (const date of sessions) perMonth.set(date.slice(0, 7), [...(perMonth.get(date.slice(0, 7)) ?? []), date]);
  const months = [...perMonth.values()];
  const month: Category = {
    key: 'month', title: 'Calendar', unit: 'sessions this month', current: perMonth.get(today.slice(0, 7))?.length ?? 0,
    tiers: [8, 12, 16, 20].map((goal) => ({ goal, label: `${goal} sessions in a month`, earned: months.map((m) => m[goal - 1]).filter(Boolean).sort()[0] })),
  };

  const list = [
    streak,
    workouts,
    month,
    counted('water', 'Water', 'goal days', dates((d) => (d.water ?? 0) >= waterGoal), [1, 7, 30, 100, 200], (n) => (n === 1 ? 'First full day' : `${n} days at your goal`)),
    counted('food', 'Food diary', 'days', dates((d) => d.foods?.length || d.calories != null), [1, 7, 30, 100, 200], (n) => plural(n, 'day logged', 'days logged')),
    counted('steps', 'Steps', 'goal days', dates((d) => (d.steps ?? 0) >= stepGoal), [1, 7, 30, 100], (n) => (n === 1 ? 'Step goal met' : `${n} days at your goal`)),
    counted('sleep', 'Sleep', 'nights on target', dates((d) => (d.sleepMin ?? 0) >= sleepGoal), [7, 30, 100, 200], (n) => `${n} nights on target`),
    counted('weighIns', 'Weigh-ins', 'weigh-ins', weighed, [1, 10, 30, 100], (n) => plural(n, 'weigh-in')),
  ];
  if (journey) {
    const dir = journey.losing ? -1 : 1;
    list.push({
      key: 'weight', title: 'Milestones', unit: 'kg', current: journey.marks.filter((m) => m.reached).length,
      tiers: journey.marks.map((m, i) => ({
        goal: i + 1,
        label: m.final ? `Target: ${m.kg} kg` : `${m.kg} kg`,
        earned: m.reached ? journey.history.find((p) => (p.value - m.kg) * dir >= 0)?.date ?? today : undefined,
      })),
    });
  }
  return list;
}

/** The most recently earned badge in a category, and the next one to go for. */
export const latest = (c: Category) => c.tiers.filter((t) => t.earned).sort((a, b) => a.earned!.localeCompare(b.earned!) || a.goal - b.goal).at(-1);
export const nextTier = (c: Category) => c.tiers.find((t) => !t.earned);
