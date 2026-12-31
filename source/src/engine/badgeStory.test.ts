import { describe, expect, it } from 'vitest';
import type { Daily } from '../types';
import { badges } from './badges';
import { badgeStory } from './badgeStory';

const goals = { waterGoal: 2000, stepGoal: 8000, sleepGoal: 450 };
const today = '2026-06-30';
const night = (date: string, sleepMin: number) => ({ date, sleepMin }) as Daily;
const sleep = (daily: Daily[]) => badges({ daily, scans: [], today, ...goals, journey: null }).find((c) => c.key === 'sleep')!;

describe('sleep badges', () => {
  it('count only the nights that met the target', () => {
    expect(sleep([night('2026-06-28', 450), night('2026-06-29', 449), night('2026-06-30', 500)]).current).toBe(2);
  });
  it('say what they are for and how many are left', () => {
    const c = sleep([night('2026-06-30', 480)]);
    const story = badgeStory(c, c.tiers[0], goals);
    expect(story.what).toContain('7.5 hours');
    expect(story.why).toBe('Not earned yet: 1 of 7 nights on target.');
    expect(story.more).toBe('Next: 7 nights on target. 6 more nights on target to go.');
  });
});
