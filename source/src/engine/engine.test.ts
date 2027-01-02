import { describe, expect, it } from 'vitest';
import protocolSeed from '../seed/protocol.json';
import { seedConfig } from '../db';
import type { AppState, Daily, Protocol, Scan, Supplements } from '../types';
import { addDays, mondayOf } from './dates';
import { mergeDefaults } from './merge';
import { dietPhase, evaluateTriggers, mesoInfo } from './calendar';
import { readiness } from './readiness';
import { dayPlan, deloadSets, fastStartWarnings, planRange, scheduleIssues } from './plan';
import { outliers } from './validation';
import { supplementCards } from './supplements';
import { calibrationDelta, hydrationDistortion } from './trends';
import { csvCell, toCsv } from './export';

const athlete = { baselineWeightKg: 90, gravityWell: { lowKg: 82, highKg: 85 }, target: { weightKg: 80 } };
const protocol = protocolSeed as unknown as Protocol;
const item = (id: string, modes: string[], highSweat = false) => ({ id, name: id, dose: '', modes, highSweat });
const matrix = { blocks: [
  { id: 'pre', time: '', title: '', note: '', trainingOnly: true, items: [item('citrulline', ['fed'])] },
  { id: 'day', time: '', title: '', note: '', items: [item('salt', ['fast'], true), item('mag', ['fed', 'fast']), item('creatine', ['fed'])] },
] } as unknown as Supplements;
const START = '2026-12-28';
const state: AppState = { programmeStart: START, rehabLower: false, rehabUpper: false, dietBreaks: [], triggered: [], extraDeloadWeeks: [], activeFast: null, lastFast: null, lastBackup: null };
const day = (n: number) => addDays(START, n);
const scan = (date: string, extra: Partial<Scan> = {}): Scan => ({ date, device: 'Hume', postVoid: true, preFluid: true, ...extra });

describe('dates', () => {
  it('finds the Monday', () => expect(mondayOf('2026-12-29')).toBe(START));
});

describe('new defaults reaching an installed app', () => {
  const base = { a: 1, nest: { b: 2, list: [1] } };
  it('takes new values you never edited and keeps the ones you did', () => {
    expect(mergeDefaults(base, { a: 9, nest: { b: 2, list: [1] } }, { a: 1, nest: { b: 3, list: [1, 2], c: 4 } }))
      .toEqual({ a: 9, nest: { b: 3, list: [1, 2], c: 4 } });
  });
  it('leaves an edited list alone', () => {
    expect(mergeDefaults(base, { ...base, nest: { b: 2, list: [7] } }, { a: 2, nest: { b: 2, list: [1, 2] } }))
      .toEqual({ a: 2, nest: { b: 2, list: [7] } });
  });
});

describe('calendar', () => {
  it('deloads every fourth week', () => {
    expect([0, 7, 14, 21, 28].map((n) => mesoInfo(day(n), state, protocol).isDeload)).toEqual([false, false, false, true, false]);
  });
  it('schedules a diet break after 7 weeks, then restarts the deficit clock', () => {
    expect(dietPhase(day(48), state, protocol)).toMatchObject({ inBreak: false, daysUntilBreak: 1 });
    expect(dietPhase(day(49), state, protocol)).toMatchObject({ inBreak: true, day: 1, length: 14 });
    expect(dietPhase(day(63), state, protocol)).toMatchObject({ inBreak: false, deficitWeek: 1, daysUntilBreak: 49 });
  });
  it('triggers one break on Gravity Well entry and never twice', () => {
    // The rebuild starts at 90 kg, then three readings inside the well.
    const scans = [scan(day(0), { weightKg: 90 }), ...[0, 1, 2].map((n) => scan(day(7 + n), { weightKg: 84.6 }))];
    const result = evaluateTriggers(scans, state, protocol, athlete, day(9))!;
    expect(result.dietBreaks).toHaveLength(1);
    expect(result.dietBreaks[0].start).toBe(day(14));
    expect(result.triggered).toEqual(['milestone-85', 'gravity-well']);
    expect(evaluateTriggers(scans, { ...state, ...result }, protocol, athlete, day(9))).toBeNull();
  });
  it('does not fire on a rebuild that starts inside the Gravity Well', () => {
    const scans = [0, 1, 2].map((n) => scan(day(n), { weightKg: 84 }));
    expect(evaluateTriggers(scans, state, protocol, athlete, day(2))).toBeNull();
  });
  it('ignores a single low weigh-in', () => {
    expect(evaluateTriggers([scan(day(1), { weightKg: 84 })], state, protocol, athlete, day(1))).toBeNull();
  });
});

describe('readiness', () => {
  const check = (today: Partial<Daily>, history: Daily[] = []) => readiness([...history, { date: day(10), ...today }], day(10), protocol).level;
  it('applies sleep and HRV bands at their edges', () => {
    expect(check({ sleepMin: 390, hrv: 38 })).toBe('green');
    expect(check({ sleepMin: 389, hrv: 45 })).toBe('amber');
    expect(check({ sleepMin: 329, hrv: 45 })).toBe('red');
    expect(check({ sleepMin: 450, hrv: 37 })).toBe('amber');
    expect(check({ sleepMin: 450, hrv: 31 })).toBe('red');
  });
  it('counts High-day streaks', () => {
    const good = { sleepMin: 450, hrv: 50 };
    expect(check(good, [{ date: day(9), intensity: 'H' }])).toBe('amber');
    expect(check(good, [{ date: day(9), intensity: 'H' }, { date: day(8), intensity: 'H' }])).toBe('red');
  });
  it('flags a big drop against the 7-day average', () => {
    const history = [7, 8, 9].map((n) => ({ date: day(n), hrv: 60 }));
    expect(check({ hrv: 45, sleepMin: 450 }, history)).toBe('amber');
  });
  it('is pending without a check-in', () => expect(check({})).toBe('pending'));
});

describe('day plan', () => {
  const plan = (n: number, extra = {}) => dayPlan(day(n), { state, protocol, ...extra });
  it('seed schedule has no conflicts', () => expect(scheduleIssues(protocol)).toEqual([]));
  it('flags back-to-back High days', () => {
    const bad = { ...protocol, schedule: protocol.schedule.map((s) => (s.day === 3 ? { ...s, intensity: 'H' as const } : s)) };
    expect(scheduleIssues(bad).join(' ')).toContain('Days 2 and 3');
  });
  it('warns when a fast does not fit the planned window', () => {
    const at = (n: number, hour: number) => new Date(`${day(n)}T${hour}:00:00`);
    expect(fastStartWarnings(at(4, 19), { state, protocol })).toEqual([]);
    expect(fastStartWarnings(at(1, 11), { state, protocol }).join(' ')).toContain('High day');
    expect(fastStartWarnings(at(8, 19), { state, protocol }).join(' ')).toContain('not your planned fast window');
  });
  it('puts the extended fast on a rest day in week A only', () => {
    expect(plan(5)).toMatchObject({ nutrition: 'fast', mode: 'fast', intensity: 'L', protein: null });
    expect(plan(12).nutrition).toBe('18:6');
  });
  it('never fasts past 16:8 in deload or diet break, across a whole year', () => {
    for (const p of planRange(START, 365, { state, protocol })) {
      if (p.meso.isDeload || p.diet.inBreak) expect(p.nutrition).toBe('16:8');
      if (p.nutrition === 'fast') expect(p.intensity).not.toBe('H');
    }
  });
  it('never plans back-to-back High days across a year', () => {
    const days = planRange(START, 365, { state, protocol });
    days.slice(1).forEach((p, i) => expect(p.intensity === 'H' && days[i].intensity === 'H').toBe(false));
  });
  it('cuts deload sets by 40 to 50%', () => {
    for (const key of ['A', 'B', 'C']) {
      const ex = protocol.sessions[key].exercises;
      const before = ex.reduce((a, e) => a + e.sets, 0);
      const after = deloadSets(ex, 45).reduce((a, b) => a + b, 0);
      expect(1 - after / before).toBeGreaterThanOrEqual(0.4);
      expect(1 - after / before).toBeLessThanOrEqual(0.5);
    }
  });
  it('downgrades on red and swaps lower-body work in tendon mode', () => {
    expect(plan(3, { level: 'red' })).toMatchObject({ sessionKey: 'zone2', intensity: 'L', trainingDay: false });
    const rehab = dayPlan(day(3), { state: { ...state, rehabLower: true }, protocol });
    expect(rehab.exercises.every((e) => e.region !== 'lower' || e.swappedFor || e.name === 'Hip Thrust')).toBe(true);
  });
});

describe('supplements', () => {
  const ids = (...args: Parameters<typeof supplementCards> extends [unknown, ...infer R] ? R : never) =>
    supplementCards(matrix, ...args).flatMap((b) => b.items.map((i) => i.id));
  it('shields the fast: no Meal 1, salt and magnesium on', () => {
    const fast = ids('fast', false, false);
    expect(fast).toContain('salt');
    expect(fast).toContain('mag');
    expect(fast).not.toContain('creatine');
    expect(fast).not.toContain('citrulline');
  });
  it('keeps salt off fed days unless it is a high-sweat session', () => {
    expect(ids('fed', true, false)).not.toContain('salt');
    expect(ids('fed', true, true)).toContain('salt');
  });
});

describe('guards and analytics', () => {
  it('flags the spec outliers', () => {
    const prev = [scan(day(0), { weightKg: 110 })];
    const found = outliers({ calories: 6001, sleepMin: 100, hrv: 151 }, scan(day(1), { weightKg: 105 }), prev, protocol);
    expect(found).toHaveLength(4);
    expect(outliers({ calories: 6000, sleepMin: 120, hrv: 10 }, scan(day(1), { weightKg: 106 }), prev, protocol)).toEqual([]);
  });
  it('averages Hume minus BioAge', () => {
    const scans = [scan(day(0), { weightKg: 110 }), scan(day(0), { device: 'BioAge', weightKg: 111 })];
    expect(calibrationDelta(scans)[0]).toMatchObject({ average: -1, pairs: 1 });
  });
  it('detects dehydration distortion only when lean mass also falls', () => {
    const scans = [scan(day(0), { leanMassKg: 80, bodyWaterPct: 59 }), scan(day(1), { leanMassKg: 78, bodyWaterPct: 57.9 })];
    expect(hydrationDistortion(scans, day(1), 58)).not.toBeNull();
    expect(hydrationDistortion([scans[0], { ...scans[1], leanMassKg: 81 }], day(1), 58)).toBeNull();
  });
  it('escapes CSV', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(toCsv([{ date: day(0), hrv: 40 }], [scan(day(0), { weightKg: 110 })]).split('\r\n')).toHaveLength(2);
  });
});

describe('settings shape guard', () => {
  it('accepts the seed and names the first problem', async () => {
    const { shapeError } = await import('./shape');
    expect(shapeError(protocol, structuredClone(protocol), 'protocol')).toBeNull();
    expect(shapeError(protocol, { ...protocol, schedule: [{ day: 1 }] }, 'protocol')).toContain('schedule[0].session');
    expect(shapeError(protocol, { ...protocol, sessions: { ...protocol.sessions, D: {} } }, 'protocol')).toContain('sessions.D');
  });
});

describe('session length', () => {
  it('is worked out from the sets and any cardio, to the nearest five minutes', async () => {
    const { sessionMinutes } = await import('./plan');
    expect([sessionMinutes(19, 20), sessionMinutes(12, 20), sessionMinutes(12)]).toEqual([85, 65, 45]);
  });
});

describe('stand-ins for a sore lower back', () => {
  const { protocol, state } = seedConfig();
  const input = { protocol, state: { ...state, sore: ['lowerBack'] }, today: '2026-03-02' };
  const lower = Array.from({ length: 14 }, (_, i) => dayPlan(addDays('2026-03-02', i), input)).find((p) => p.sessionKey === 'B')!;

  it('never lists the same movement twice', () => {
    const names = lower.exercises.map((e) => e.swappedFor ?? e.name);
    expect(names.filter((n) => n.startsWith('Supported leg press'))).toHaveLength(1);
    expect(names.some((n) => n.startsWith('Leg extension and hamstring curl'))).toBe(false);
    expect(lower.notes.join(' ')).toContain('Leg Press');
  });
});
