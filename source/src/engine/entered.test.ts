import { describe, expect, it } from 'vitest';
import { entered } from './entered';

describe('what counts as an entry', () => {
  it('counts what a person records', () => {
    expect(entered({ date: '2026-12-30', water: 500 })).toBe(true);
    expect(entered({ date: '2026-12-30', hrv: 40 })).toBe(true);
  });

  it('does not count figures that only arrived by sync', () => {
    expect(entered({ date: '2026-12-30', steps: 4000, burnKcal: 2000, activeKcal: 400, hrv: 27, hrvFrom: 'google' })).toBe(false);
    expect(entered(undefined)).toBe(false);
  });
});
