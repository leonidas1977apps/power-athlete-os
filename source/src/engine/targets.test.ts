import { describe, expect, it } from 'vitest';
import { buildSchedule, caffeineCutoff, caffeineLeft, dayStartHour, guard, restingKcal, targets } from './targets';
import type { Profile } from '../types';

const base: Profile = { sex: 'male', age: 40, heightCm: 180, weightKg: 90, goal: 'lose', pace: 0.5, dayJob: 'seated', sessions: 4, minutes: 60, experience: 'regular', eating: 'open', allergens: [], health: [], bedtime: '23:00' };

describe('targets', () => {
  it('uses Mifflin-St Jeor', () => {
    expect(restingKcal(base)).toBe(900 + 1125 - 200 + 5);
    expect(restingKcal({ ...base, sex: 'female' })).toBe(900 + 1125 - 200 - 161);
  });

  it('builds a deficit for fat loss and adds logged training', () => {
    const rest = targets(base, { trained: 'none' });
    const hard = targets(base, { trained: 'H' });
    expect(rest.adjustment).toBeLessThan(0);
    expect(hard.kcal).toBeGreaterThan(rest.kcal);
    expect(hard.exercise).toBe(630);
    expect(rest.kcal % 10).toBe(0);
  });

  it('never cuts more than a quarter, or below the floor', () => {
    const t = targets({ ...base, pace: 0.75, weightKg: 160 }, { trained: 'none' });
    expect(-t.adjustment).toBeLessThanOrEqual(t.burn * 0.25 + 5);
    const small = targets({ ...base, sex: 'female', age: 60, heightCm: 150, weightKg: 50, sessions: 0 });
    expect(small.kcal).toBeGreaterThanOrEqual(Math.min(1200, Math.floor(small.burn / 10) * 10));
    expect(small.floored).toBe(true);
  });

  it('eats at maintenance on a diet break, and adds a surplus for muscle', () => {
    expect(targets(base, { maintenance: true }).adjustment).toBe(0);
    expect(targets({ ...base, goal: 'muscle' }).adjustment).toBeGreaterThan(0);
  });

  it('macros add up to roughly the calories', () => {
    const t = targets(base);
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(10);
  });

  it('refuses a cut and fasting where it is not safe', () => {
    for (const p of [{ ...base, age: 16 }, { ...base, health: ['pregnant'] }, { ...base, health: ['eating'] }, { ...base, weightKg: 55 }]) {
      expect(guard(p)).toMatchObject({ noDeficit: true, noFasting: true });
      expect(targets(p).adjustment).toBe(0);
    }
    expect(guard({ ...base, health: ['diabetes'] })).toMatchObject({ noDeficit: false, noFasting: true });
    expect(guard(base).reasons).toEqual([]);
  });

  it('sets caffeine eight hours before bed', () => {
    expect(caffeineCutoff('23:00')).toBe('15:00');
    expect(caffeineCutoff('00:30')).toBe('16:30');
    expect(caffeineCutoff('09:00')).toBe('01:00');
  });

  it('judges caffeine against the next sleep, day or night', () => {
    const at = (h: number) => new Date(2026, 11, 29, h, 0);
    expect(caffeineLeft(at(8), '15:00', '23:00')).toBeGreaterThan(0);
    expect(caffeineLeft(at(0), '15:00', '23:00')).toBeLessThan(0);
    expect(caffeineLeft(at(22), '01:00', '09:00')).toBe(3 * 3_600_000);
    expect(caffeineLeft(at(3), '01:00', '09:00')).toBeLessThan(0);
    expect(dayStartHour('09:00')).toBe(9);
    expect(dayStartHour('23:00')).toBe(0);
  });

  it('honours a calorie figure the person sets, within the floor', () => {
    expect(targets({ ...base, kcalTarget: 2200 }).kcal).toBe(2200);
    expect(targets({ ...base, kcalTarget: 900 })).toMatchObject({ kcal: 1500, floored: true });
    const pregnant = targets({ ...base, health: ['pregnant'], kcalTarget: 1200 });
    expect(pregnant.adjustment).toBeGreaterThanOrEqual(-5);
  });

  it('matches the schedule to the sessions asked for', () => {
    const s = buildSchedule({ ...base, sessions: 3 }, 'open');
    expect(s).toHaveLength(14);
    expect(s.filter((d) => d.session !== 'rest')).toHaveLength(6);
  });
});

describe('healing and recent events', () => {
  const p = { sex: 'male', age: 40, heightCm: 180, weightKg: 90, goal: 'lose', pace: 0.5, dayJob: 'seated', sessions: 3, minutes: 45, experience: 'regular', eating: 'open', allergens: [], health: [], bedtime: '23:00' } as const;
  const usual = targets({ ...p, allergens: [], health: [] });

  it('halves a cut while healing, and only then eases nothing further', () => {
    const healing = targets({ ...p, allergens: [], health: [] }, { healing: true, trim: 200 });
    expect(healing.kcal).toBeGreaterThan(usual.kcal);
  });

  it('eases a fat-loss day after an event, but not where a cut is unsafe', () => {
    expect(targets({ ...p, allergens: [], health: [] }, { trim: 100 }).kcal).toBe(usual.kcal - 100);
    const unsafe = { ...p, allergens: [], health: ['eating'] };
    expect(targets(unsafe, { trim: 100 }).kcal).toBe(targets(unsafe).kcal);
  });
});

describe('height and weight not given', () => {
  const p = { sex: 'female', age: 30, heightCm: 0, weightKg: 0, goal: 'muscle', pace: 0.5, dayJob: 'seated', sessions: 3, minutes: 45, experience: 'regular', eating: '16:8', allergens: [], health: ['eating'], bedtime: '23:00' } as Parameters<typeof guard>[0];
  it('keeps the eating disorder limits and raises no low weight warning', () => {
    for (const heightCm of [0, 168]) {
      const g = guard({ ...p, heightCm });
      expect(g).toMatchObject({ noDeficit: true, noFasting: true, hideNumbers: true });
      expect(g.reasons).toHaveLength(1);
    }
  });
});
