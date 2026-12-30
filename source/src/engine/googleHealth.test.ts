import { describe, expect, it } from 'vitest';
import { googleWorkouts } from './googleHealth';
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
