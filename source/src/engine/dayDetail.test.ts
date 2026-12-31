import { describe, expect, it } from 'vitest';
import { dayDetail } from './dayDetail';
import type { Daily } from '../types';

const of = (day: Omit<Daily, 'date'>, hide = false) => dayDetail('2026-12-28', { daily: [{ date: '2026-12-28', ...day }], scans: [{ date: '2026-12-28', device: 'Hume', weightKg: 80, postVoid: true, preFluid: true }], waterGoal: 2500 }, hide);

describe('the figures behind a past day', () => {
  it('says what was recorded for each goal', () => {
    const d = of({ mood: 4, sleepMin: 437, water: 1750, foods: [{ id: 'a', name: 'Porridge', source: 'manual', kcal: 400 }], workout: [{ id: 'w', name: 'Walk', kind: 'cardio', minutes: 30 }] });
    expect(d).toMatchObject({ mood: 'Good', body: '80 kg · 7h 17m sleep', food: '1 item · 400 kcal', water: '1,750 of 2,500 ml', training: 'Walk, 30 min' });
  });

  it('leaves blanks blank, and hides figures when asked', () => {
    expect(of({})).toMatchObject({ mood: '', food: '', training: '', rest: '' });
    expect(of({ foods: [{ id: 'a', name: 'Toast', source: 'manual', kcal: 200 }] }, true)).toMatchObject({ body: '', food: '1 item' });
  });
});
