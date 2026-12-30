import { describe, expect, it } from 'vitest';
import { googleNights, googleWorkouts, sleepPatches } from './googleHealth';
import { hollow, relabel } from './watch';

describe('Google Health workouts', () => {
  it('reads an exercise record', () => {
    const [w] = googleWorkouts([{ exercise: { exerciseType: 'RUNNING', activeDuration: '1800s', interval: { civilStartTime: { date: { year: 2026, month: 12, day: 29 }, time: { hours: 7, minutes: 5 } } }, metricsSummary: { caloriesKcal: 320.4, distanceMillimeters: 5_000_000 } } }]);
    expect(w.start).toBe('2026-12-29 07:05:00');
    expect(w.entry).toMatchObject({ name: 'Running', kind: 'cardio', minutes: 30, distanceKm: 5, kcal: 320 });
  });

  it('spots strength work and falls back to the time span', () => {
    const [w] = googleWorkouts([{ exercise: { exerciseType: 'STRENGTH_TRAINING', interval: { startTime: '2026-12-29T12:00:00Z', endTime: '2026-12-29T12:45:00Z' } } }]);
    expect(w.entry).toMatchObject({ name: 'Strength training', kind: 'strength', minutes: 45 });
    expect(w.entry.kcal).toBeUndefined();
  });

  it('renames only unnamed watch sessions, keeping the watch id', () => {
    expect(relabel({ name: 'Workout', watchId: 'a|Workout' }, ' Squash ')).toEqual({ name: 'Squash', watchId: 'a|Workout' });
    expect(relabel({ name: 'Workout' }, 'Squash').name).toBe('Workout');
    expect(relabel({ name: 'Running', watchId: 'b' }, 'Squash').name).toBe('Running');
    expect(relabel({ name: 'Workout', watchId: 'c' }, '  ').name).toBe('Workout');
  });

  it('treats an unnamed session with no calories as left-over data', () => {
    expect(hollow({ watchId: '2026-12-29 09:00:00|Workout' })).toBe(true);
    expect(hollow({ watchId: '2026-12-29 09:00:00|Workout', kcal: 600 })).toBe(false);
    expect(hollow({ watchId: '2026-12-29 09:00:00|Stretching' })).toBe(false);
    expect(hollow({})).toBe(false);
  });

  it('skips records with no workout or start', () => {
    expect(googleWorkouts([{}, { exercise: { exerciseType: 'WALKING' } }])).toEqual([]);
  });
});

describe('Google Health sleep', () => {
  const sleep = (endTime: string, asleep: string, metadata = {}) => ({ sleep: { interval: { endTime, endUtcOffset: '3600s' }, metadata, summary: { minutesAsleep: asleep, stagesSummary: [{ type: 'REM', minutes: '90' }, { type: 'DEEP', minutes: '70' }] } } });

  it('logs a night against the day of waking, on the wearer’s clock', () => {
    expect(googleNights([sleep('2026-12-28T23:30:00Z', '407')])).toEqual([{ date: '2026-12-29', sleepMin: 407, remSleepMin: 90, deepSleepMin: 70 }]);
  });

  it('keeps the main night and leaves naps out', () => {
    const nights = googleNights([sleep('2026-12-29T06:00:00Z', '400', { mainSleep: true }), sleep('2026-12-29T08:00:00Z', '420'), sleep('2026-12-29T14:00:00Z', '30', { nap: true }), {}]);
    expect(nights.map((n) => n.sleepMin)).toEqual([400]);
  });

  it('never replaces typed sleep, and updates its own imports', () => {
    const nights = [{ date: '2026-12-27', sleepMin: 400 }, { date: '2026-12-28', sleepMin: 410 }, { date: '2026-12-29', sleepMin: 420 }];
    const due = sleepPatches(nights, [{ date: '2026-12-27', sleepMin: 480 }, { date: '2026-12-28', sleepMin: 200, sleepFrom: 'google' }, { date: '2026-12-29', hrv: 40 }]);
    expect(due.map((d) => d.date)).toEqual(['2026-12-28', '2026-12-29']);
  });
});
