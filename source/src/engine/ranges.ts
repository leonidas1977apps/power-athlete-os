// The stretches of time a graph can show: a day, a week, a month, three months, a year or everything.
import { addDays, diffDays, fmtDate } from './dates';

export type Range = 'D' | 'W' | 'M' | '3M' | 'Y' | 'All';
export const DAYS: Record<Exclude<Range, 'All'>, number> = { D: 1, W: 7, M: 30, '3M': 91, Y: 365 };
export const RANGE_OPTIONS = (['D', 'W', 'M', '3M', 'Y', 'All'] as const).map((value) => ({ value, label: value }));

export interface Period { from: string; to: string; label: string; earlier: boolean }

/** `back` counts whole periods before the one ending today. `first` is the oldest day with anything on it. */
export function periodFor(range: Range, today: string, back: number, first: string): Period {
  const to = range === 'All' ? today : addDays(today, -back * DAYS[range]);
  const from = range === 'All' ? (first < today ? first : today) : addDays(to, -(DAYS[range] - 1));
  const short = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) });
  const label = range === 'D'
    ? diffDays(today, to) === 0 ? 'Today' : diffDays(today, to) === 1 ? 'Yesterday' : fmtDate(to, { weekday: 'short', day: 'numeric', month: 'short' })
    : `${short(from)} to ${short(to)}`;
  return { from, to, label, earlier: range !== 'All' && first < from };
}
