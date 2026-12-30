import { describe, expect, it } from 'vitest';
import { workoutBurn } from './energy';
import { targets } from './targets';
import type { Profile, WorkoutExercise } from '../types';

const p = { age: 40, sex: 'male', heightCm: 180, weightKg: 80, dayJob: 'seated', sessions: 3, minutes: 60, goal: 'lose', pace: 0.5, health: [], experience: 'some' } as unknown as Profile;
const e = (x: Partial<WorkoutExercise>): WorkoutExercise => ({ id: 'a', name: 'x', kind: 'cardio', ...x });
const squat = e({ kind: 'strength', sets: [{ reps: 5, kg: 100 }] });

describe('calories burned by workouts', () => {
  it('adds up what the watch recorded', () => {
    expect(workoutBurn([e({ kcal: 300 }), e({ kcal: 200 })], p, 80)).toEqual({ kcal: 500, from: 'recorded' });
  });

  it('estimates from minutes and from hand-typed sets', () => {
    expect(workoutBurn([e({ minutes: 30 })], p, 80)).toEqual({ kcal: 200, from: 'estimated' });
    expect(workoutBurn([squat], p, 80)).toEqual({ kcal: 400, from: 'estimated' });
  });

  it('does not count a gym session twice', () => {
    expect(workoutBurn([squat, e({ kind: 'strength', kcal: 350 })], p, 80)?.kcal).toBe(350);
  });

  it('leaves the usual estimate alone when nothing counts', () => {
    expect(workoutBurn([], p, 80)).toBeUndefined();
    expect(workoutBurn([e({})], p, 80)).toBeUndefined();
  });

  it('raises the target by what was burned', () => {
    const rest = targets(p, { trained: 'none' });
    const trained = targets(p, { trained: 'none', workoutKcal: 500 });
    expect(trained.burn - rest.burn).toBe(500);
    expect(trained.kcal - rest.kcal).toBeGreaterThan(400);
  });
});
