// The measures that can be laid side by side, grouped so that only related things are compared.
import type { Daily, Scan, WorkoutExercise } from '../types';
import { addDays, diffDays, fmtSleep } from './dates';
import { totals } from './food';
import { performed } from './workout';

export const MOST = 3;

type Day = { log?: Daily; scan?: Scan };
export interface Metric { key: string; label: string; unit: string; read: (day: Day) => number | undefined; show?: (n: number) => string }
export interface Group { key: 'body' | 'recovery' | 'training' | 'nutrition'; label: string; metrics: Metric[] }

const scan = (key: keyof Scan, label: string, unit: string): Metric => ({ key, label, unit, read: (d) => d.scan?.[key] as number | undefined });
const logged = (key: keyof Daily, label: string, unit: string): Metric => ({ key, label, unit, read: (d) => d.log?.[key] as number | undefined });
const sleep = (key: keyof Daily, label: string): Metric => ({ key, label, unit: 'h', read: (d) => (d.log?.[key] == null ? undefined : Math.round(((d.log[key] as number) / 60) * 100) / 100), show: (n) => fmtSleep(Math.round(n * 60)) });

const done = (log?: Daily): WorkoutExercise[] => log?.workout?.filter(performed) ?? [];
/** A total, or nothing at all when there was nothing to add up. */
const some = (n: number) => (n > 0 ? Math.round(n) : undefined);
const eaten = (key: 'kcal' | 'protein' | 'fibre' | 'sugar', label: string, unit: string): Metric => ({ key, label, unit, read: (d) => (d.log?.foods?.length ? Math.round(totals(d.log.foods)[key]) : undefined) });

export const GROUPS: Group[] = [
  { key: 'body', label: 'Body composition', metrics: [scan('weightKg', 'Weight', 'kg'), scan('bodyFatPct', 'Body fat', '%'), scan('fatMassKg', 'Fat mass', 'kg'), scan('leanMassKg', 'Lean mass', 'kg'), scan('muscleKg', 'Skeletal muscle', 'kg'), scan('bodyWaterPct', 'Body water', '%'), scan('ecwL', 'Extracellular water', 'L'), scan('icwL', 'Intracellular water', 'L'), scan('visceralFat', 'Visceral fat', '')] },
  { key: 'recovery', label: 'Sleep and recovery', metrics: [logged('hrv', 'HRV', 'ms'), logged('rhr', 'Resting heart rate', 'bpm'), sleep('sleepMin', 'Sleep'), logged('sleepScore', 'Sleep score', ''), sleep('deepSleepMin', 'Deep sleep'), sleep('remSleepMin', 'REM sleep'), logged('charge', 'Readiness', ''), logged('mood', 'Mood (1 to 5)', '')] },
  { key: 'training', label: 'Training', metrics: [
    { key: 'minutes', label: 'Minutes trained', unit: 'min', read: (d) => some(done(d.log).reduce((n, e) => n + (e.minutes ?? 0), 0)) },
    { key: 'volume', label: 'Weight lifted', unit: 'kg', read: (d) => some(done(d.log).reduce((n, e) => n + (e.sets ?? []).reduce((m, s) => m + (s.reps ?? 0) * (s.kg ?? 0), 0), 0)) },
    { key: 'intensity', label: 'Intensity', unit: '', read: (d) => (d.log?.intensity && d.log.intensity !== 'none' ? { L: 1, M: 2, H: 3 }[d.log.intensity] : undefined), show: (n) => ['', 'Low', 'Medium', 'High'][Math.round(n)] ?? '' },
    logged('maxHr', 'Max heart rate', 'bpm'), logged('charge', 'Readiness', ''), logged('hrv', 'HRV', 'ms'),
    logged('steps', 'Steps', ''), logged('activeKcal', 'Active energy', 'kcal'), logged('burnKcal', 'Energy burned', 'kcal'),
  ] },
  { key: 'nutrition', label: 'Food and water', metrics: [eaten('kcal', 'Calories', 'kcal'), eaten('protein', 'Protein', 'g'), eaten('fibre', 'Fibre', 'g'), eaten('sugar', 'Sugar', 'g'), logged('water', 'Water', 'ml'), { ...scan('weightKg', 'Weight', 'kg') }] },
];

export const showValue = (m: Metric, n: number) => (m.show ? m.show(n) : `${Math.round(n * 10) / 10}${m.unit === '%' || m.unit === 'g' ? m.unit : m.unit ? ` ${m.unit}` : ''}`);

export type Row = { date: string } & Record<string, number | string | undefined>;

/** One row per day from `from` to `today`, holding the chosen measures and each one scaled 0 to 100 within its own range. */
export function exploreRows(metrics: Metric[], daily: Daily[], scans: Scan[], from: string, today: string): Row[] {
  const logs = new Map(daily.map((d) => [d.date, d]));
  // Body readings come from the home scale, so two devices are never mixed on one line.
  const home = new Map(scans.filter((s) => s.device === 'Hume').map((s) => [s.date, s]));
  const rows: Row[] = Array.from({ length: Math.max(1, diffDays(today, from) + 1) }, (_, i) => {
    const date = addDays(from, i);
    const day = { log: logs.get(date), scan: home.get(date) };
    return { date, ...Object.fromEntries(metrics.map((m) => [m.key, m.read(day)])) };
  });
  for (const m of metrics) {
    const values = rows.map((r) => r[m.key]).filter((v): v is number => typeof v === 'number');
    const low = Math.min(...values), span = Math.max(...values) - low;
    for (const r of rows) if (typeof r[m.key] === 'number') r[`${m.key}:scaled`] = span ? (((r[m.key] as number) - low) / span) * 100 : 50;
  }
  return rows;
}
