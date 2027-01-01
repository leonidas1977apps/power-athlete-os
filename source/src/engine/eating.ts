// The daily eating window: usual times, exceptions by weekday, and what actually happened.
// Times are minutes from 00:00 of the day they belong to, so a late night can run past 1440.
import { addDays, weekdayIndex } from './dates';
import type { EatingTimes, Nutrition } from '../types';

/** No window is ever shorter than this. */
const SHORTEST = 180;
/** A late night leaves at least this to eat in. It stays an hour under the usual window, or the times could never come back. */
const AFTER_LATE = 360;
/** How far the opening moves back towards usual each day, and the furthest it is carried either side. */
const STEP = 60;
/** However late the last meal, the opening is never pushed back more than this. The fast is shorter that once. */
const FURTHEST = 240;
const HOURS: Partial<Record<Nutrition, number>> = { '16:8': 16, '18:6': 18 };

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toClock = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
/** A time that reads earlier than the window opens belongs to the small hours after it. */
const after = (t: string, open: number) => (toMin(t) <= open ? toMin(t) + 1440 : toMin(t));

export interface EatingWindow {
  open: number;
  close: number;
  fastHours: number;
  /** When it would open with no late night behind it. */
  usualOpen: number;
  /** Last meal before this window, as minutes from this day (so normally negative). */
  lastMeal?: number;
}

/** Null when the day has no eating window: not a fasting day, or taken off. */
export function eatingWindow(date: string, nutritionOf: (d: string) => Nutrition, times: EatingTimes): EatingWindow | null {
  let previous: number | undefined;
  let result: EatingWindow | null = null;
  // Minutes the opening is running away from usual (below zero is early), and when an early finish frees the next day.
  let drift = 0;
  // Whether the day before was changed by hand, as opposed to following the weekly plan.
  let byHand = false;
  let freeAt: number | undefined;
  // Start two weeks back, so a change carries forward until it has worked itself out.
  for (let ago = 14; ago >= 0; ago--) {
    const d = addDays(date, -ago);
    const hours = HOURS[nutritionOf(d)];
    const day = times.days[weekdayIndex(d)] ?? {};
    const log = times.log[d] ?? {};
    if (!hours || (log.off ?? day.off)) {
      previous = undefined;
      result = null;
      drift = 0;
      byHand = false;
      freeAt = undefined;
      continue;
    }
    const usualOpen = toMin(day.first ?? times.usual);
    const lastMeal = previous == null ? undefined : previous - 1440;
    if (freeAt != null) drift = Math.max(-FURTHEST, Math.min(0, freeAt - usualOpen));
    const open = log.first ? toMin(log.first) : Math.min(usualOpen + FURTHEST, Math.max(usualOpen + drift, lastMeal == null ? 0 : lastMeal + hours * 60));
    const last = log.last ?? day.last;
    const planned = last ? after(last, usualOpen) : usualOpen + (24 - hours) * 60;
    // Starting early ends early too. A time they gave for tonight stands as given.
    const shift = log.last ? 0 : Math.min(0, log.first ? open - usualOpen : drift);
    const least = open > usualOpen ? Math.max(SHORTEST, Math.min(AFTER_LATE, planned - usualOpen - 60)) : SHORTEST;
    const close = Math.max(planned + shift, open + least);
    result = { open, close, fastHours: hours, usualOpen, lastMeal };
    previous = log.done ? after(log.done, Math.min(open, usualOpen)) : close;
    // Finishing early lets the next day open early. Otherwise any head start, or any delay a change by hand
    // caused, shrinks by a step a day.
    const finishedEarly = !!log.done && previous < close;
    freeAt = finishedEarly ? previous + hours * 60 - 1440 : undefined;
    const from = log.first ? open - usualOpen : drift;
    const delayed = open - usualOpen > 0 && (byHand || drift > 0);
    drift = delayed ? Math.max(0, Math.min(FURTHEST, open - usualOpen - STEP)) : Math.min(0, from + STEP);
    byHand = !!(log.done || log.last);
  }
  return result;
}

export type EatingStatus = 'before' | 'eating' | 'closed';

export function eatingStatus(now: number, w: EatingWindow, log: { ate?: string; done?: string } = {}): EatingStatus {
  if (log.done && now >= after(log.done, Math.min(w.open, w.usualOpen))) return 'closed';
  if (log.ate && now >= toMin(log.ate)) return now <= w.close ? 'eating' : 'closed';
  return now < w.open ? 'before' : now <= w.close ? 'eating' : 'closed';
}

/** The prompts for one day. */
export function windowPrompts(w: EatingWindow | null): { time: string; title: string; body: string }[] {
  if (!w) return [];
  return [
    { at: w.open, title: 'Eating window open', body: 'Time for your first meal.' },
    { at: w.close - 30, title: '30 minutes left to eat', body: 'Have your last meal now.' },
    { at: w.close, title: 'Window closed', body: 'Your fast starts now.' },
  ].filter((p) => p.at < 1440).map(({ at, ...p }) => ({ ...p, time: toClock(at) }));
}

export interface CatchUp {
  today: EatingWindow | null;
  /** The days still away from the usual times after this change. */
  days: { date: string; open: number; close: number }[];
  /** The first day back on the usual times. */
  backOn?: string;
}

/** What a change to one day does to the days after it, until the usual times return. */
export function catchUp(date: string, nutritionOf: (d: string) => Nutrition, times: EatingTimes, patch: EatingTimes['log'][string]): CatchUp {
  const changed = { ...times, log: { ...times.log, [date]: { ...times.log[date], ...patch } } };
  const result: CatchUp = { today: eatingWindow(date, nutritionOf, changed), days: [] };
  for (let i = 1; i <= 14; i++) {
    const d = addDays(date, i);
    const w = eatingWindow(d, nutritionOf, changed);
    const usual = eatingWindow(d, nutritionOf, { ...times, log: {} });
    if (!w || !usual) continue;
    if (w.open === usual.open && w.close === usual.close) return { ...result, backOn: d };
    result.days.push({ date: d, open: w.open, close: w.close });
  }
  return result;
}
