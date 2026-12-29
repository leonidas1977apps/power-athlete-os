import type { AppState, DietBreakEvent, Protocol, Scan } from '../types';
import { addDays, diffDays, mondayOf, nextMonday } from './dates';
import { movingAverage } from './trends';

const mod = (n: number, m: number) => ((n % m) + m) % m;

export interface Meso { week: number; isDeload: boolean; manual: boolean; fortnightDay: number; abWeek: 'A' | 'B' }

export function mesoInfo(date: string, state: AppState, protocol: Protocol): Meso {
  const offset = diffDays(date, state.programmeStart);
  const week = mod(Math.floor(offset / 7), protocol.mesocycle.weeks) + 1;
  const manual = state.extraDeloadWeeks.includes(mondayOf(date));
  const fortnightDay = mod(offset, 14) + 1;
  return { week, manual, isDeload: manual || week === protocol.mesocycle.deloadWeek, fortnightDay, abWeek: fortnightDay <= 7 ? 'A' : 'B' };
}

export interface DietPhase {
  inBreak: boolean;
  /** 1-based day of the current break */
  day: number;
  length: number;
  reason: string;
  eventId: string | null;
  /** Days until the next break starts (0 while in one) */
  daysUntilBreak: number;
  nextStart: string;
  deficitWeek: number;
}

/** Walk deficit blocks forward from the programme start; an event (manual or milestone) can pull a break earlier. */
export function dietPhase(date: string, state: AppState, protocol: Protocol): DietPhase {
  const { deficitWeeks, breakDays } = protocol.dietBreak;
  const blockDays = Math.max(1, deficitWeeks) * 7;
  const events = state.dietBreaks.filter((e) => !e.cancelled).sort((a, b) => a.start.localeCompare(b.start));
  let cursor = state.programmeStart;
  for (;;) {
    const autoStart = addDays(cursor, blockDays);
    const event = events.find((e) => e.start >= cursor && e.start <= autoStart);
    const start = event ? event.start : autoStart;
    const length = Math.max(1, event ? event.days : breakDays);
    const reason = event ? event.reason : `Scheduled after ${deficitWeeks} weeks of deficit`;
    const until = diffDays(start, date);
    if (until > 0) {
      return { inBreak: false, day: 0, length, reason, eventId: event?.id ?? null, daysUntilBreak: until, nextStart: start, deficitWeek: Math.max(1, Math.floor(diffDays(date, cursor) / 7) + 1) };
    }
    const end = addDays(start, length);
    if (date < end) {
      return { inBreak: true, day: diffDays(date, start) + 1, length, reason, eventId: event?.id ?? null, daysUntilBreak: 0, nextStart: start, deficitWeek: 0 };
    }
    cursor = end;
  }
}

/** The first Clean Scan replaces the seeded anchor weight. */
export function baselineWeight(scans: Scan[], anchorKg: number): number {
  const first = scans
    .filter((s) => s.weightKg != null && s.postVoid && s.preFluid)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.device === 'Hume' ? -1 : 1))[0];
  return first?.weightKg ?? anchorKg;
}

/** Gravity Well entry and 5 kg milestones, judged on the 7-day average (needs 3+ readings) so one odd weigh-in cannot fire it. */
export function evaluateTriggers(
  scans: Scan[],
  state: AppState,
  protocol: Protocol,
  athlete: { baselineWeightKg: number; gravityWell: { highKg: number }; target: { weightKg: number } },
  today: string,
): Pick<AppState, 'dietBreaks' | 'triggered'> | null {
  const hume = scans.filter((s) => s.device === 'Hume' && s.weightKg != null);
  const series = (hume.length ? hume : scans.filter((s) => s.weightKg != null)).map((s) => ({ date: s.date, value: s.weightKg! }));
  const avg = movingAverage(series, today, 7, 3);
  if (avg == null) return null;

  const fired: { key: string; label: string }[] = [];
  const baseline = baselineWeight(scans, athlete.baselineWeightKg);
  const step = protocol.dietBreak.milestoneStepKg;
  if (step > 0) {
    for (let kg = baseline - step; kg >= athlete.target.weightKg - 0.001; kg -= step) {
      if (avg <= kg) fired.push({ key: `milestone-${Math.round(kg)}`, label: `${step} kg milestone (${kg.toFixed(1)} kg)` });
    }
  }
  // "Entering" the well only counts when you started above it.
  if (baseline > athlete.gravityWell.highKg && avg <= athlete.gravityWell.highKg) fired.push({ key: 'gravity-well', label: 'entered the Gravity Well' });
  const fresh = fired.filter((f) => !state.triggered.includes(f.key));
  if (!fresh.length) return null;

  const triggered = [...state.triggered, ...fresh.map((f) => f.key)];
  const phase = dietPhase(today, state, protocol);
  // Already on a break, or one is under a fortnight away: record the milestone without stacking another.
  if (phase.inBreak || phase.daysUntilBreak <= 14) return { dietBreaks: state.dietBreaks, triggered };
  const event: DietBreakEvent = {
    id: `auto-${today}`,
    start: nextMonday(today),
    days: protocol.dietBreak.breakDays,
    reason: `Triggered: ${fresh.map((f) => f.label).join(' and ')}`,
  };
  return { dietBreaks: [...state.dietBreaks, event], triggered };
}
