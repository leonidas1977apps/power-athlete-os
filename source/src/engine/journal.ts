// Injuries and planned events, and how they bend the plan.
import type { Daily, Injury, PlannedEvent } from '../types';
import { addDays, diffDays } from './dates';
import { JOINTS, type Joint } from './joints';
import { totals } from './food';

export const MUSCLES = [
  { key: 'hamstring', label: 'Hamstring', side: 'lower', match: /deadlift|good morning|pull[- ]?through|hamstring|leg curl|lunge|swing|sled|hip thrust/i },
  { key: 'quad', label: 'Front of thigh', side: 'lower', match: /squat|lunge|leg press|leg extension|step[- ]?up|sled/i },
  { key: 'groin', label: 'Groin', side: 'lower', match: /adductor|squat|lunge|sled/i },
  { key: 'calfMuscle', label: 'Calf muscle', side: 'lower', match: /calf|sled|jump|lunge/i },
  { key: 'chest', label: 'Chest', side: 'upper', match: /(?<!leg )press|\bfly|push[- ]?up|\bdip/i },
  { key: 'back', label: 'Back muscle', side: 'upper', match: /\brow|pulldown|pull[- ]?up|deadlift/i },
] as const;

export const INJURY_AREAS = [...MUSCLES.map((m) => ({ key: m.key as string, label: m.label as string, side: m.side as 'upper' | 'lower' })), ...JOINTS.map((j) => ({ key: j.key as string, label: j.label as string, side: j.side as 'upper' | 'lower' }))];
export const areaLabel = (key: string) => INJURY_AREAS.find((a) => a.key === key)?.label ?? key;

/** Unhealed on `date`. The day it is marked healed, it no longer counts. */
export const activeInjuries = (injuries: Injury[] = [], date: string) => injuries.filter((i) => i.start <= date && (!i.end || date < i.end));

/** A niggle is watched; a strain or tear also changes how much you eat and how long goals take. */
export const healing = (injuries: Injury[] | undefined, date: string) => activeInjuries(injuries, date).some((i) => i.severity !== 'niggle');

export const injurySide = (i: Injury) => INJURY_AREAS.find((a) => a.key === i.area)?.side;
export const injuryJoints = (active: Injury[]) => active.map((i) => i.area).filter((a): a is Joint => JOINTS.some((j) => j.key === a));

/** Exercises that load an injured muscle are left out rather than swapped. */
export function muscleRest(exercise: string, active: Injury[]): string | undefined {
  const hit = MUSCLES.find((m) => active.some((i) => i.area === m.key) && m.match.test(exercise));
  return hit && `Leave out: ${hit.label.toLowerCase()} is healing`;
}

export const injuryDays = (i: Injury, today: string) => Math.max(1, diffDays(i.end ?? today, i.start) + (i.end ? 0 : 1));

export const EVENT_SIZES = { small: { label: 'A bit extra', kcal: 300 }, medium: { label: 'A good meal out', kcal: 700 }, big: { label: 'A full celebration', kcal: 1200 } } as const;

export const REBALANCE_DAYS = 7;
const MOST_PER_EVENT = 1400;

/** How much gentler than usual `date` should be, to even out events in the week before it. */
export function rebalance(date: string, events: PlannedEvent[] = [], daily: Daily[], usual: number): number {
  let trim = 0;
  for (const e of events) {
    const after = diffDays(date, e.date);
    if (after < 1 || after > REBALANCE_DAYS) continue;
    const food = daily.find((d) => d.date === e.date)?.foods;
    // What was actually eaten beats the guess made beforehand.
    const extra = food?.length ? Math.max(0, totals(food).kcal - usual) : EVENT_SIZES[e.size].kcal;
    trim += Math.min(extra, MOST_PER_EVENT) / REBALANCE_DAYS;
  }
  // Never more than a tenth of a day, however many events there were.
  return Math.round(Math.min(trim, usual * 0.1) / 10) * 10;
}

export interface Milestone { kg: number; reached: boolean; date?: string; final: boolean }

/**
 * Steps from where someone started to their target, with rough dates.
 * `perWeek` is the planned change in kg; `lost` adds time already lost to injury.
 */
export function milestones(startKg: number, targetKg: number, nowKg: number, perWeek: number, today: string, lostDays = 0): Milestone[] {
  const total = targetKg - startKg;
  if (!total || perWeek <= 0) return [];
  const dir = Math.sign(total);
  const step = Math.abs(total) > 12 ? 5 : Math.abs(total) > 5 ? 2.5 : 1;
  const marks: number[] = [];
  for (let kg = startKg + dir * step; (targetKg - kg) * dir > step / 3; kg += dir * step) marks.push(Math.round(kg * 10) / 10);
  marks.push(targetKg);
  return marks.map((kg) => {
    const reached = (nowKg - kg) * dir >= 0;
    return { kg, reached, final: kg === targetKg, date: reached ? undefined : addDays(today, Math.round((Math.abs(kg - nowKg) / perWeek) * 7) + lostDays) };
  });
}
