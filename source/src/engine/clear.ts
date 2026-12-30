// What can be deleted on its own, from the Dev tools. Lab results, DNA, targets, plans and settings are never listed here.
import type { AppState, Daily } from '../types';

export interface Category {
  id: string;
  label: string;
  /** Fields taken off each day. */
  daily?: (keyof Daily)[];
  /** Fields of the app's state put back to empty. */
  state?: Partial<AppState>;
  table?: 'scans' | 'photos';
}

export const CATEGORIES: Category[] = [
  { id: 'food', label: 'Food and diet', daily: ['foods', 'calories', 'proteinG', 'adherence'] },
  { id: 'water', label: 'Water', daily: ['water'] },
  { id: 'workouts', label: 'Workouts, typed or imported', daily: ['workout'] },
  { id: 'session', label: 'Training session details', daily: ['intensity', 'sessionType', 'maxHr', 'saunaMin', 'rested', 'highSweat', 'pulsio'] },
  { id: 'sleep', label: 'Sleep', daily: ['sleepMin', 'sleepScore', 'remSleepMin', 'deepSleepMin', 'restfulSleepMin', 'sleepFrom', 'sleepTrack'] },
  { id: 'recovery', label: 'Recovery readings (HRV, heart rate, charge, Lumen)', daily: ['hrv', 'hrvFrom', 'rhr', 'charge', 'lumen'] },
  { id: 'activity', label: 'Steps and energy burned', daily: ['steps', 'burnKcal', 'activeKcal'] },
  { id: 'mood', label: 'Mood, journal and symptoms', daily: ['mood', 'journal', 'notes', 'symptoms'] },
  { id: 'supplements', label: 'Supplements taken', daily: ['taken'] },
  { id: 'fasting', label: 'Fasts', state: { activeFast: null, lastFast: null } },
  { id: 'joints', label: 'Sore joints', state: { sore: [], rehabLower: false, rehabUpper: false } },
  { id: 'injuries', label: 'Injuries', state: { injuries: [] } },
  { id: 'events', label: 'Planned events', state: { events: [] } },
  { id: 'scans', label: 'Weigh-ins and body scans', table: 'scans' },
  { id: 'photos', label: 'Progress photos', table: 'photos' },
];

/** The day without those fields, or null when nothing is left on it. */
export function strip(day: Daily, fields: (keyof Daily)[]): Daily | null {
  const next = { ...day };
  for (const f of fields) delete next[f];
  return Object.keys(next).some((k) => k !== 'date' && k !== 'sample') ? next : null;
}

/** How many entries a category holds, so an empty one can say so. */
export function count(c: Category, daily: Daily[], state: AppState, scans: number, photos: number): number {
  if (c.daily) return daily.filter((d) => c.daily!.some((f) => d[f] !== undefined)).length;
  if (c.table) return c.table === 'scans' ? scans : photos;
  return Object.keys(c.state!).reduce((n, k) => {
    const v = state[k as keyof AppState];
    return n + (Array.isArray(v) ? v.length : v ? 1 : 0);
  }, 0);
}
