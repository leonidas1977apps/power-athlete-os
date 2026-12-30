import { describe, expect, it } from 'vitest';
import { dayPatches, googleActivity, googleHrv, googleNights, googleWorkouts, sleepPatches, sleepTrack } from './googleHealth';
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

describe('Google Health sleep stages', () => {
  const at = (time: string) => `2026-12-29T${time}:00Z`;
  const stage = (type: string, from: string, to: string) => ({ type, startTime: at(from), endTime: at(to) });

  it('draws the night on the wearer’s clock, joining a stage that carries on', () => {
    const track = sleepTrack({ interval: { startTime: at('00:47'), startUtcOffset: '3600s', endTime: at('02:47') }, stages: [stage('DEEP', '00:47', '01:17'), stage('LIGHT', '01:17', '02:00'), stage('LIGHT', '02:00', '02:30'), stage('REM', '02:30', '02:47')] });
    expect(track).toEqual({ start: '01:47', minutes: 120, spans: [['deep', 0, 30], ['light', 30, 73], ['rem', 103, 17]] });
  });

  it('draws nothing for records without real stages', () => {
    expect(sleepTrack({ interval: { startTime: at('00:00'), endTime: at('01:00') }, stages: [stage('ASLEEP', '00:00', '01:00')] })).toBeUndefined();
    expect(sleepTrack({})).toBeUndefined();
  });
});

describe('Google Health steps, energy and HRV', () => {
  const day = { civilStartTime: { date: { year: 2026, month: 12, day: 29 } } };

  it('brings the daily totals together', () => {
    expect(googleActivity([{ ...day, steps: { countSum: '4357' } }], [{ ...day, totalCalories: { kcalSum: 2033.6 } }], [{ ...day, activeEnergyBurned: { kcalSum: 412.2 } }]))
      .toEqual([{ date: '2026-12-29', steps: 4357, burnKcal: 2034, activeKcal: 412 }]);
  });

  it('reads daily HRV', () => {
    expect(googleHrv([{ dailyHeartRateVariability: { date: { year: 2026, month: 12, day: 29 }, averageHeartRateVariabilityMilliseconds: 27.4 } }, {}])).toEqual([{ date: '2026-12-29', hrv: 27 }]);
  });

  it('keeps HRV typed by hand, and writes nothing when nothing changed', () => {
    const found = { nights: [], activity: [{ date: '2026-12-29', steps: 100 }], hrv: [{ date: '2026-12-29', hrv: 30 }] };
    expect(dayPatches(found, [{ date: '2026-12-29', hrv: 45, steps: 100 }]).days).toEqual([]);
    expect(dayPatches(found, []).days).toEqual([{ date: '2026-12-29', patch: { steps: 100, hrv: 30, hrvFrom: 'google' } }]);
  });
});
