import { describe, expect, it } from 'vitest';
import { attendance, sessionsOn, weekSummary } from './week';
import type { Daily, Scan } from '../types';

const food = (id: string, kcal: number) => ({ id, name: id, source: 'manual' as const, kcal, protein: 10 });

describe('training sessions', () => {
  const watch = (id: string, kind: 'cardio' | 'strength' = 'cardio') => ({ id, name: id, kind, minutes: 40, watchId: id });
  const lift = (id: string) => ({ id, name: id, kind: 'strength' as const, sets: [{ reps: 5, kg: 60 }] });

  it('counts imported sessions that were never given an intensity', () => {
    const w = weekSummary([{ date: '2026-12-28', workout: [watch('padel'), watch('run')] }, { date: '2026-12-29', workout: [watch('padel2')] }], [], '2026-12-29');
    expect(w.trained).toEqual({ sessions: 3, days: 2 });
  });

  it('counts a set of lifts as one session, and not twice alongside the watch', () => {
    expect(sessionsOn({ date: 'd', workout: [lift('squat'), lift('press')], intensity: 'H' })).toBe(1);
    expect(sessionsOn({ date: 'd', workout: [watch('gym', 'strength'), lift('squat')] })).toBe(1);
    expect(sessionsOn({ date: 'd', workout: [{ id: 'x', name: 'blank', kind: 'cardio' }], intensity: 'none' })).toBe(0);
  });
});

describe('weekSummary', () => {
  const daily: Daily[] = [
    { date: '2026-12-22', foods: [food('old', 999)] }, // outside the seven days
    { date: '2026-12-23', foods: [food('a', 500)], intensity: 'H', sleepMin: 420 },
    { date: '2026-12-29', foods: [food('b', 700), food('c', 300)], intensity: 'L', sleepMin: 480 },
  ];
  const scan = (date: string, weightKg: number): Scan => ({ date, device: 'Hume', weightKg, postVoid: true, preFluid: true });
  const w = weekSummary(daily, [scan('2026-12-29', 79.2), scan('2026-12-23', 80)], '2026-12-29');

  it('adds up the last seven days only, averaging over days with food', () => {
    expect(w.days.map((d) => d.date)[0]).toBe('2026-12-23');
    expect(w.total.kcal).toBe(1500);
    expect(w.foodDays).toBe(2);
    expect(w.average.kcal).toBe(750);
  });

  it('reports training, sleep and weight change', () => {
    expect(w.intensity).toEqual({ L: 1, M: 0, H: 1 });
    expect(w.trained).toEqual({ sessions: 2, days: 2 });
    expect(w.sleepMin).toBe(450);
    expect(w.weight?.change).toBe(-0.8);
  });
});

describe('attendance', () => {
  const cardio = (id: string) => ({ id, name: id, kind: 'cardio' as const, minutes: 20, watchId: id });
  it('counts a day of several activities as one visit and keeps them all', () => {
    const log = { date: '2027-01-01', workout: [cardio('row'), cardio('bike'), cardio('walk')] };
    expect(sessionsOn(log)).toBe(3);
    expect(attendance(log)).toBe(1);
  });
  it('counts nothing on a day with no training', () => expect(attendance({ date: '2027-01-01' })).toBe(0));
});
