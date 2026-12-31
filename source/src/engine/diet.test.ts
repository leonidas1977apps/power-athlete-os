import { describe, expect, it } from 'vitest';
import { mealLines } from './diet';

const lines = ['Greens first', 'Clean protein (meats, fish, whey isolate, egg yolks)'];

describe('meal order for a diet', () => {
  it('is left alone without one', () => expect(mealLines(lines, undefined)).toEqual(lines));
  it('names no meat or fish for vegans, and nothing they are allergic to', () => {
    const [, protein] = mealLines(lines, 'vegan', ['soybeans']);
    expect(protein).not.toMatch(/meat|fish|egg|whey|tofu|tempeh/i);
    expect(protein).toContain('lentils');
  });
});
