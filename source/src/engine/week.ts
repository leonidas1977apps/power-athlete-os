// Seven days of logs added up: what was eaten, how training went and how weight moved.
import type { Daily, Scan } from '../types';
import { addDays } from './dates';
import { totals } from './food';

export interface Week {
  days: { date: string; log?: Daily; kcal: number; items: number }[];
  /** Days with any food logged. Averages are over these, so a forgotten day does not flatter the figure. */
  foodDays: number;
  total: ReturnType<typeof totals>;
  average: ReturnType<typeof totals>;
  sessions: { L: number; M: number; H: number };
  sleepMin?: number;
  mood?: number;
  weight?: { first: number; last: number; change: number };
}

export function weekSummary(daily: Daily[], scans: Scan[], end: string): Week {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(end, i - 6);
    const log = daily.find((d) => d.date === date);
    return { date, log, kcal: totals(log?.foods).kcal, items: log?.foods?.length ?? 0 };
  });
  const foodDays = days.filter((d) => d.items > 0).length;
  const total = totals(days.flatMap((d) => d.log?.foods ?? []));
  const average = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, foodDays ? Math.round((v / foodDays) * (k === 'salt' ? 10 : 1)) / (k === 'salt' ? 10 : 1) : 0])) as Week['total'];
  const count = (i: 'L' | 'M' | 'H') => days.filter((d) => d.log?.intensity === i).length;
  const sleeps = days.map((d) => d.log?.sleepMin).filter((x): x is number => x != null);
  const weights = scans
    .filter((s) => s.device === 'Hume' && s.weightKg != null && s.date >= days[0].date && s.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => s.weightKg!);
  const moods = days.map((d) => d.log?.mood).filter((x): x is number => x != null);
  return {
    mood: moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : undefined,
    days, foodDays, total, average,
    sessions: { L: count('L'), M: count('M'), H: count('H') },
    sleepMin: sleeps.length ? Math.round(sleeps.reduce((a, b) => a + b, 0) / sleeps.length) : undefined,
    weight: weights.length > 1 ? { first: weights[0], last: weights.at(-1)!, change: Math.round((weights.at(-1)! - weights[0]) * 10) / 10 } : undefined,
  };
}
