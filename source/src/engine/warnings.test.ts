import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../types';
import { foodWarnings } from './warnings';

const targets = { kcal: 2000, carbs: 200, fat: 70, sugar: 50 };
const food = (more: Partial<FoodEntry>): FoodEntry => ({ id: '1', name: 'Test food', source: 'manual', ...more });
const keys = (input: Partial<Parameters<typeof foodWarnings>[0]>) => foodWarnings({ entries: [], targets, fasting: false, ...input }).map((w) => w.key);

describe('food warnings', () => {
  it('calls out a sugary meal before it is saved', () => {
    expect(keys({ extra: [{ sugar: 9 }, { sugar: 8 }] })).toContain('sugar-meal');
    expect(keys({ extra: [{ sugar: 6 }] })).toEqual([]);
  });
  it('warns when close to and at the calorie target', () => {
    expect(foodWarnings({ entries: [food({ kcal: 1750 })], targets, fasting: false })[0].title).toMatch(/Nearly/);
    expect(foodWarnings({ entries: [food({ kcal: 2100 })], targets, fasting: false })[0].title).toMatch(/enough/);
  });
  it('reminds as the eating window runs out', () => {
    const window = { open: 720, close: 1080 };
    expect(keys({ now: 1020, window })).toEqual(['window']);
    expect(keys({ now: 800, window })).toEqual([]);
  });
  it('says nothing on a fast day', () => {
    expect(keys({ fasting: true, now: 1320, entries: [food({ kcal: 3000 })] })).toEqual([]);
  });
});
