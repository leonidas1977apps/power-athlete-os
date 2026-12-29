import { describe, expect, it } from 'vitest';
import { adapt, soreOf, sorePatch } from './joints';
import { allergenHits } from './allergens';
import type { Exercise } from '../types';

const ex = (name: string, region: Exercise['region'], sub?: string): Exercise => ({ name, region, sub, sets: 3, reps: '8' });

describe('sore joints', () => {
  it('reads the older lower and upper switches', () => {
    expect(soreOf({ rehabLower: true, rehabUpper: false })).toEqual(['knee', 'ankle']);
    expect(soreOf({ sore: [], rehabLower: true, rehabUpper: false })).toEqual([]);
  });

  it('only swaps what leans on the sore joint', () => {
    const calf = ex('Seated Calf Raise', 'lower', 'Mid-range only');
    expect(adapt(calf, ['ankle'])).toEqual({ swappedFor: 'Mid-range only' });
    expect(adapt(calf, ['shoulder'])).toEqual({});
    expect(adapt(ex('Romanian Deadlift', 'lower', 'Cable pull-through'), ['lowerBack']).swappedFor).toBe('Seated hamstring curl');
  });

  it('says go easy when there is no swap', () => {
    expect(adapt(ex('Neutral-Grip Lat Pulldown', 'upper'), ['upperBack'])).toEqual({});
    expect(adapt(ex('Machine Chest Press', 'upper'), ['shoulder']).caution).toContain('shoulder');
  });

  it('sets the conditioning flags from the joints', () => {
    expect(sorePatch(['lowerBack'])).toMatchObject({ rehabLower: true, rehabUpper: false });
  });
});

describe('allergies', () => {
  it('prefers what the product declares, then looks at the words', () => {
    expect(allergenHits(['milk'], { name: 'Bar', allergens: ['milk'] })).toEqual([{ label: 'Milk', declared: true }]);
    expect(allergenHits(['eggs', 'custom:kiwi'], { name: 'Kiwi and eggs' }).map((h) => h.label)).toEqual(['Eggs', 'kiwi']);
  });

  it('does not take peanut butter or oat milk for dairy', () => {
    expect(allergenHits(['milk'], { name: 'Peanut butter on toast with oat milk' })).toEqual([]);
  });
});
