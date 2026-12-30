import { describe, expect, it } from 'vitest';
import { CATEGORIES, count, strip } from './clear';
import type { AppState, Daily } from '../types';

const category = (id: string) => CATEGORIES.find((c) => c.id === id)!;
const day: Daily = { date: '2026-12-30', water: 500, sleepMin: 420, workout: [] };

describe('deleting some entries', () => {
  it('takes off only the chosen fields', () => {
    expect(strip(day, category('water').daily!)).toEqual({ date: '2026-12-30', sleepMin: 420, workout: [] });
  });

  it('drops a day with nothing left', () => {
    expect(strip({ date: '2026-12-30', water: 500, sample: true }, ['water'])).toBeNull();
  });

  it('counts days, list items and single values', () => {
    const state = { injuries: [{}, {}], activeFast: null, lastFast: {} } as unknown as AppState;
    expect(count(category('sleep'), [day, { date: '2026-12-29' }], state, 0, 0)).toBe(1);
    expect(count(category('injuries'), [], state, 0, 0)).toBe(2);
    expect(count(category('fasting'), [], state, 0, 0)).toBe(1);
  });

  it('never offers lab results, DNA or settings', () => {
    expect(CATEGORIES.flatMap((c) => Object.keys(c.state ?? {}))).not.toContain('profile');
    expect(CATEGORIES.every((c) => c.table !== ('labs' as string))).toBe(true);
  });
});
