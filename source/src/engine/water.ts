// Daily water: the goal, the milestones along the way and the run of days it was met.
import type { Daily } from '../types';
import { addDays } from './dates';

export const DEFAULT_GOAL = 2500;
export const GOALS_ML = [2000, 2250, 2500, 2750, 3000];
export const MILESTONES = [
  [0.25, 'Off the mark'],
  [0.5, 'Halfway'],
  [0.75, 'Nearly there'],
  [1, 'Goal reached'],
] as const;

/** The last milestone passed, and how much more reaches the next. */
export function progress(ml: number, goal: number) {
  const reached = MILESTONES.filter(([at]) => ml >= at * goal);
  const next = MILESTONES[reached.length];
  return { share: Math.min(1, ml / goal), reached: reached.length, label: reached.at(-1)?.[1], toNext: next ? Math.ceil(next[0] * goal - ml) : 0 };
}

/** Days in a row the goal was met, counting back from today. An unfinished today does not break it. */
export function streak(daily: Daily[], goal: number, today: string): number {
  const met = new Set(daily.filter((d) => (d.water ?? 0) >= goal).map((d) => d.date));
  let n = 0;
  for (let d = met.has(today) ? today : addDays(today, -1); met.has(d); d = addDays(d, -1)) n++;
  return n;
}
