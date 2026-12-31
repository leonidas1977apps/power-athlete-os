import { describe, expect, it } from 'vitest';
import type { Daily } from '../types';
import { addDays } from './dates';
import { badges, latest, nextTier } from './badges';

const today = '2026-06-30';
const day = (ago: number, more: Partial<Daily>) => ({ date: addDays(today, -ago), ...more }) as Daily;
const build = (daily: Daily[]) => badges({ daily, scans: [], today, waterGoal: 2000, stepGoal: 8000, sleepGoal: 420, journey: null });

describe('badges', () => {
  it('dates each badge from the day it was reached', () => {
    const water = build([day(2, { water: 2000 }), day(1, { water: 2500 }), day(0, { water: 500 })]);
    const streak = water.find((c) => c.key === 'streak')!;
    expect(latest(streak)).toMatchObject({ goal: 3, earned: today });
    expect(nextTier(streak)!.goal).toBe(7);
  });
  it('breaks a run on a missed day but keeps the badge', () => {
    const streak = build([day(10, { water: 250 }), day(9, { water: 250 }), day(8, { water: 250 })]).find((c) => c.key === 'streak')!;
    expect(streak.current).toBe(0);
    expect(latest(streak)!.earned).toBe(addDays(today, -8));
  });
  it('has nothing earned with nothing entered', () => {
    expect(build([]).every((c) => !latest(c))).toBe(true);
  });
});
