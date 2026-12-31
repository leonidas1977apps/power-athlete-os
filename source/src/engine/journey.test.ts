import { describe, expect, it } from 'vitest';
import type { Profile, Scan } from '../types';
import { addDays } from './dates';
import { hasTarget, journey, weeklyRate } from './journey';

const today = '2026-06-30';
// Made-up figures.
const profile = { goal: 'lose', weightKg: 90, targetKg: 80, heightCm: 180, pace: 0.5, age: 35, sex: 'male', health: [], sessions: 3 } as unknown as Profile;
const weighIns = (kg: (i: number) => number) => Array.from({ length: 29 }, (_, i) => ({ date: addDays(today, i - 28), device: 'Hume', weightKg: kg(i) }) as unknown as Scan);

describe('journey', () => {
  it('counts down to a safe target and flags each step', () => {
    const road = journey(profile, weighIns((i) => 90 - i * 0.06), [], today)!;
    expect(road.status).toBe('onTrack');
    expect(road.daysLeft).toBeGreaterThan(0);
    expect(road.marks.at(-1)).toMatchObject({ kg: 80, final: true });
    expect(road.share).toBeGreaterThan(0);
  });
  it('says when the weight is heading the other way', () => {
    expect(journey(profile, weighIns((i) => 88 + i * 0.05), [], today)!.status).toBe('drifting');
  });
  it('tries a faster pace without changing the profile', () => {
    expect(journey(profile, [], [], today, 0.75)!.daysLeft).toBeLessThan(journey(profile, [], [], today)!.daysLeft);
    expect(profile.pace).toBe(0.5);
  });
  it('shows no countdown to an unhealthy or wrong-way target', () => {
    expect(hasTarget({ ...profile, targetKg: 50 })).toBe(false);
    expect(hasTarget({ ...profile, targetKg: 95 })).toBe(false);
    expect(hasTarget({ ...profile, age: 16 })).toBe(false);
  });
  it('needs a spread of readings before judging the pace', () => {
    expect(weeklyRate([{ date: today, value: 80 }], today)).toBeUndefined();
  });
});
