import { describe, expect, it } from 'vitest';
import { healing, milestones, muscleRest, rebalance } from './journal';
import type { Injury, PlannedEvent } from '../types';

const injury: Injury = { id: '1', area: 'hamstring', severity: 'strain', start: '2026-12-20' };
const party: PlannedEvent = { id: '1', date: '2026-12-20', name: 'Birthday', size: 'medium' };

describe('injuries', () => {
  it('counts until healed, and rests what loads the muscle', () => {
    expect(healing([injury], '2026-12-29')).toBe(true);
    expect(healing([{ ...injury, end: '2026-12-29' }], '2026-12-29')).toBe(false);
    expect(muscleRest('Romanian Deadlift', [injury])).toContain('hamstring');
    expect(muscleRest('Machine Chest Press', [injury])).toBeUndefined();
  });
});

describe('planned events', () => {
  it('evens out over the following week only, never by more than a tenth', () => {
    expect(rebalance('2026-12-20', [party], [], 2000)).toBe(0);
    expect(rebalance('2026-12-21', [party], [], 2000)).toBe(100);
    expect(rebalance('2026-12-28', [party], [], 2000)).toBe(0);
    expect(rebalance('2026-12-21', [party, party, party, party], [], 2000)).toBe(200);
  });

  it('uses what was logged on the day when there is something', () => {
    const daily = [{ date: '2026-12-20', foods: [{ id: 'a', name: 'a', source: 'manual' as const, kcal: 1500 }] }];
    expect(rebalance('2026-12-21', [party], daily, 2000)).toBe(0);
  });
});

describe('milestones', () => {
  it('steps down to the target with later dates for lost time', () => {
    const [first, ...rest] = milestones(90, 80, 89, 0.5, '2026-12-29');
    expect(first).toMatchObject({ kg: 87.5, reached: false, date: '2027-01-19' });
    expect(rest.at(-1)).toMatchObject({ kg: 80, final: true });
    expect(milestones(90, 80, 89, 0.5, '2026-12-29', 7)[0].date).toBe('2027-01-26');
  });
});
