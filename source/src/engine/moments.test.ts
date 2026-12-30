import { describe, expect, it } from 'vitest';
import { momentBetween, weightMarks, type Snapshot } from './moments';
import type { Profile, Scan } from '../types';

const before: Snapshot = { date: '2026-12-30', records: 'a', done: ['mood'], total: 3, entered: true, streak: 3, reached: [], target: 70 };
const after = (change: Partial<Snapshot>) => momentBetween(before, { ...before, records: 'b', ...change });

describe('moments', () => {
  it('marks nothing on a new day or when no record changed', () => {
    expect(momentBetween(before, { ...before, done: ['mood', 'food'] })).toBeNull();
    expect(after({ date: '2026-12-31' })).toBeNull();
  });

  it('marks a save, a goal and a full day', () => {
    expect(after({})).toEqual({ kind: 'saved' });
    expect(after({ done: ['mood', 'food'] })).toEqual({ kind: 'goal', keys: ['food'], left: 1 });
    expect(after({ done: ['mood', 'food', 'water'] })).toEqual({ kind: 'day' });
    expect(after({ done: [] })).toEqual({ kind: 'saved' });
  });

  it('marks a streak only when today is first entered', () => {
    const fresh = { ...before, entered: false, done: [], streak: 6 };
    expect(momentBetween(fresh, { ...fresh, records: 'b', entered: true, streak: 7, done: ['mood'] })).toEqual({ kind: 'streak', days: 7 });
    expect(after({ streak: 7 })).toEqual({ kind: 'saved' });
  });

  it('puts the target above everything else', () => {
    expect(after({ reached: [75] })).toEqual({ kind: 'step', kg: 75 });
    expect(after({ reached: [75, 70], done: ['mood', 'food', 'water'] })).toEqual({ kind: 'target', kg: 70 });
  });
});

describe('weight marks', () => {
  const p = { age: 35, sex: 'male', heightCm: 180, weightKg: 90, targetKg: 80, goal: 'lose', health: [] } as unknown as Profile;
  const scans = (kg: number) => [{ date: '2026-12-30', device: 'Hume', weightKg: kg }] as Scan[];

  it('counts the steps passed on the way to the target', () => {
    expect(weightMarks(p, scans(89), '2026-12-30')).toEqual({ reached: [], target: 80 });
    expect(weightMarks(p, scans(80), '2026-12-30').reached).toContain(80);
  });

  it('marks nothing where a weight target is not safe', () => {
    for (const unsafe of [{ age: 16 }, { health: ['eating'] }, { health: ['pregnant'] }, { targetKg: 50 }]) {
      expect(weightMarks({ ...p, ...unsafe } as Profile, scans(50), '2026-12-30')).toEqual({ reached: [], target: null });
    }
  });
});
