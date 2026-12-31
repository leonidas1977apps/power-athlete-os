// The road to a target weight: where it started, where it is now, what is planned and what is actually happening.
import type { Injury, Profile, Scan } from '../types';
import { addDays, diffDays } from './dates';
import { activeInjuries, injuryDays, milestones, type Milestone } from './journal';
import { guard, minHealthyKg, PACES } from './targets';
import { movingAverage, type Point } from './trends';

export type Status = 'early' | 'onTrack' | 'ahead' | 'slower' | 'drifting' | 'there';

export interface Journey {
  losing: boolean;
  startKg: number;
  targetKg: number;
  nowKg: number;
  /** Planned change a week, in kg, as a positive figure. */
  perWeek: number;
  /** What the last four weeks of weigh-ins show, positive when heading towards the target. */
  actualPerWeek?: number;
  eta: string;
  daysLeft: number;
  /** How much of the way has been covered, 0 to 1. */
  share: number;
  history: Point[];
  marks: Milestone[];
  /** Days added to allow for an injury that is healing. */
  lost: number;
  status: Status;
}

/** Change a week fitted through the readings, or nothing where there are too few to say. */
export function weeklyRate(points: Point[], today: string, days = 28): number | undefined {
  const recent = points.filter((p) => p.date > addDays(today, -days) && p.date <= today);
  if (recent.length < 3) return undefined;
  const xs = recent.map((p) => diffDays(p.date, recent[0].date));
  if (xs[xs.length - 1] - Math.min(...xs) < 10) return undefined;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = recent.reduce((a, p) => a + p.value, 0) / recent.length;
  const top = xs.reduce((n, x, i) => n + (x - mx) * (recent[i].value - my), 0);
  const bottom = xs.reduce((n, x) => n + (x - mx) ** 2, 0);
  return bottom ? (top / bottom) * 7 : undefined;
}

/** Whether there is a target it is safe to count down to. */
export function hasTarget(p: Profile | null | undefined): p is Profile & { targetKg: number } {
  if (!p?.targetKg || (p.goal !== 'lose' && p.goal !== 'muscle') || guard(p).noDeficit) return false;
  if (p.goal === 'lose') return p.targetKg < p.weightKg && p.targetKg >= minHealthyKg(p.heightCm);
  return p.targetKg > p.weightKg;
}

/** `pace` tries out a different weekly rate without saving it. */
export function journey(p: Profile | null | undefined, scans: Scan[], injuries: Injury[] | undefined, today: string, pace?: number): Journey | null {
  if (!hasTarget(p)) return null;
  const losing = p.goal === 'lose';
  const history = scans.filter((s) => s.device === 'Hume' && s.weightKg != null && s.date <= today).map((s) => ({ date: s.date, value: s.weightKg! })).sort((a, b) => a.date.localeCompare(b.date));
  const nowKg = Math.round((movingAverage(history, today) ?? history.at(-1)?.value ?? p.weightKg) * 10) / 10;
  const chosen = pace && PACES.includes(pace as 0.5) ? pace : p.pace;
  const perWeek = ((losing ? chosen : 0.25) / 100) * nowKg;
  const serious = (injuries ?? []).filter((i) => i.severity !== 'niggle');
  // Half of each day spent healing is added back: progress slows, it does not stop.
  const lost = Math.round(activeInjuries(serious, today).reduce((n, i) => n + injuryDays(i, today), 0) / 2);
  // The furthest point from the target counts as the start, so progress made before today's profile still shows.
  const startKg = history.length ? (losing ? Math.max : Math.min)(p.weightKg, history[0].value) : p.weightKg;
  const marks = milestones(startKg, p.targetKg, nowKg, perWeek, today, lost);
  if (!marks.length) return null;
  const dir = losing ? -1 : 1;
  const there = (nowKg - p.targetKg) * dir >= 0;
  const eta = there ? today : marks[marks.length - 1].date!;
  const rate = weeklyRate(history, today);
  const actualPerWeek = rate == null ? undefined : Math.round(rate * dir * 100) / 100;
  const status: Status = there ? 'there'
    : actualPerWeek == null ? 'early'
      : actualPerWeek <= 0 ? 'drifting'
        : actualPerWeek < perWeek * 0.7 ? 'slower'
          : actualPerWeek > perWeek * 1.5 ? 'ahead' : 'onTrack';
  return {
    losing, startKg, targetKg: p.targetKg, nowKg, perWeek, actualPerWeek, eta,
    daysLeft: there ? 0 : diffDays(eta, today),
    share: Math.max(0, Math.min(1, (nowKg - startKg) / (p.targetKg - startKg))),
    history, marks, lost, status,
  };
}
