import { describe, expect, it } from 'vitest';
import { currentStreak, medalFor, scoreDay, weekOf, type StreakData } from './streaks';
import { defaultState, seedConfig } from '../db';
import type { Daily } from '../types';

const data = (daily: Daily[]): StreakData => ({ daily, scans: [], state: { ...defaultState(), extras: false }, protocol: seedConfig().protocol, supplements: seedConfig().supplements, waterGoal: 2500, today: '2026-12-30' });

describe('streaks', () => {
  it('gives a medal for anything entered, and a diamond for everything', () => {
    expect(medalFor(0, 5, false)).toBeNull();
    expect(medalFor(0, 5, true)).toBe('bronze');
    expect([1, 3, 4, 5].map((n) => medalFor(n, 5, true))).toEqual(['bronze', 'silver', 'gold', 'diamond']);
    const full: Daily = { date: '2026-12-30', mood: 4, sleepMin: 450, water: 2500, calories: 2000, workout: [{ id: 'a', name: 'Walk', kind: 'cardio', minutes: 20 }] };
    expect(scoreDay('2026-12-30', data([full])).medal).toBe('diamond');
    expect(scoreDay('2026-12-30', data([{ date: '2026-12-30', water: 250 }])).medal).toBe('bronze');
  });

  it('counts days in a row, and waits for today to finish', () => {
    const daily = ['2026-12-27', '2026-12-28', '2026-12-29'].map((date) => ({ date, mood: 3 }));
    expect(currentStreak(data(daily))).toBe(3);
    expect(currentStreak(data([...daily, { date: '2026-12-30', water: 250 }]))).toBe(4);
    expect(currentStreak(data([daily[0]]))).toBe(0);
    expect(weekOf('2026-12-30')[0]).toBe('2026-12-28');
  });
});
