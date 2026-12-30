import { describe, expect, it } from 'vitest';
import type { Profile } from '../types';
import { recommendedWater } from './water';

const person = (weightKg: number, sessions: number, health: string[] = []) => ({ weightKg, sessions, health }) as Profile;

describe('recommended water', () => {
  it('follows weight and training, within sensible limits', () => {
    expect(recommendedWater(person(74, 4))).toBe(2750);
    expect(recommendedWater(person(74, 0))).toBe(2250);
    expect(recommendedWater(person(40, 0))).toBe(1500);
    expect(recommendedWater(person(200, 5))).toBe(4000);
  });
  it('gives no personal figure without a profile or with a heart or kidney condition', () => {
    expect(recommendedWater(null)).toBe(2500);
    expect(recommendedWater(person(100, 5, ['condition']))).toBe(2500);
  });
});
