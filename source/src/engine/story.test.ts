import { describe, expect, it } from 'vitest';
import { story } from './story';

const points = (values: number[]) => values.map((value, i) => ({ date: `2026-06-${String(i + 1).padStart(2, '0')}`, value }));

describe('story', () => {
  it('finds the high and low days and the way it moved', () => {
    expect(story(points([5, 3, 8, 9]))).toMatchObject({ high: 3, low: 1, change: 4.5, average: 6.25, flat: false });
  });
  it('claims no change from one reading and no peaks from a level line', () => {
    expect(story(points([4]))!.change).toBeUndefined();
    expect(story(points([4, 4]))!.flat).toBe(true);
    expect(story([])).toBeNull();
  });
});
