import { describe, expect, it } from 'vitest';
import { periodFor } from './ranges';

describe('graph time ranges', () => {
  it('ends on today and counts the day itself', () => {
    expect(periodFor('W', '2026-12-30', 0, '2026-10-01')).toMatchObject({ from: '2026-12-24', to: '2026-12-30', earlier: true });
    expect(periodFor('D', '2026-12-30', 0, '2026-10-01')).toMatchObject({ from: '2026-12-30', to: '2026-12-30', label: 'Today' });
  });

  it('steps back a whole period at a time, and stops at the first record', () => {
    expect(periodFor('W', '2026-12-30', 1, '2026-12-10')).toMatchObject({ from: '2026-12-17', to: '2026-12-23', earlier: true });
    expect(periodFor('W', '2026-12-30', 2, '2026-12-10').earlier).toBe(false);
    expect(periodFor('D', '2026-12-30', 1, '2026-12-20').label).toBe('Yesterday');
  });

  it('shows everything for All', () => {
    expect(periodFor('All', '2026-12-30', 0, '2026-10-01')).toMatchObject({ from: '2026-10-01', to: '2026-12-30', earlier: false });
  });
});
