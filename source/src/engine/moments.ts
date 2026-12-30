// What is worth marking when records change. It praises entering things and reaching a chosen, healthy
// target; it never praises eating less.
import type { Profile, Scan } from '../types';
import type { GoalKey } from './streaks';
import { milestones } from './journal';
import { guard, minHealthyKg } from './targets';
import { movingAverage } from './trends';

/** The state of things at one moment, to compare with the next. */
export interface Snapshot {
  date: string;
  /** Every record, as text: unchanged text means nothing was entered or removed. */
  records: string;
  done: GoalKey[];
  total: number;
  /** Whether anything has been entered today. */
  entered: boolean;
  streak: number;
  /** Weight steps passed, in kg, in the order they are met. */
  reached: number[];
  target: number | null;
}

export type Moment =
  | { kind: 'target'; kg: number }
  | { kind: 'streak'; days: number }
  | { kind: 'day' }
  | { kind: 'step'; kg: number }
  | { kind: 'goal'; keys: GoalKey[]; left: number }
  | { kind: 'saved' };

export const STREAK_MARKS = [7, 30, 100, 365];

/** The one thing to mark, if any: the rarest wins. */
export function momentBetween(before: Snapshot, after: Snapshot): Moment | null {
  if (before.date !== after.date || before.records === after.records) return null;
  const steps = after.reached.filter((kg) => !before.reached.includes(kg));
  if (after.target != null && steps.includes(after.target)) return { kind: 'target', kg: after.target };
  if (!before.entered && after.entered && STREAK_MARKS.includes(after.streak)) return { kind: 'streak', days: after.streak };
  const fresh = after.done.filter((k) => !before.done.includes(k));
  if (fresh.length && after.done.length === after.total) return { kind: 'day' };
  if (steps.length) return { kind: 'step', kg: steps[steps.length - 1] };
  if (fresh.length) return { kind: 'goal', keys: fresh, left: after.total - after.done.length };
  return { kind: 'saved' };
}

/**
 * Weight steps passed, on the seven-day average so one odd reading does not count. Nothing is marked
 * where there is no safe target: under 18, pregnancy, an eating disorder history or a low weight.
 */
export function weightMarks(p: Profile | null | undefined, scans: Scan[], today: string): { reached: number[]; target: number | null } {
  const none = { reached: [], target: null };
  if (!p?.targetKg || (p.goal !== 'lose' && p.goal !== 'muscle') || guard(p).noDeficit) return none;
  if (p.goal === 'lose' && (p.targetKg >= p.weightKg || p.targetKg < minHealthyKg(p.heightCm))) return none;
  if (p.goal === 'muscle' && p.targetKg <= p.weightKg) return none;
  const weights = scans.filter((s) => s.device === 'Hume' && s.weightKg != null).map((s) => ({ date: s.date, value: s.weightKg! }));
  const now = movingAverage(weights, today);
  if (now == null) return none;
  // The pace only sets the estimated dates, which are not used here.
  return { reached: milestones(p.weightKg, p.targetKg, now, 1, today).filter((m) => m.reached).map((m) => m.kg), target: p.targetKg };
}
