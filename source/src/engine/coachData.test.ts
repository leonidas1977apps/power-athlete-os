import { describe, expect, it } from 'vitest';
import { dayDetailFor, latestBody, recentTraining } from './coachData';
import type { Daily, Scan } from '../types';

const day = (date: string): Daily => ({ date, workout: [{ id: '1', name: 'Test press', kind: 'strength', sets: [{ reps: 5, kg: 40 }] }, { id: '2', name: 'Walk', kind: 'cardio', minutes: 20, kcal: 90 }] });

describe('what the coach is told about a day', () => {
  it('names each exercise done', () => {
    expect(dayDetailFor(day('2026-01-10'), false).workout).toEqual(['Test press: 5 @ 40 kg', 'Walk: 20 min · 90 kcal']);
  });
  it('leaves calories out when figures are hidden', () => {
    expect(dayDetailFor(day('2026-01-10'), true).workout[1]).toBe('Walk: 20 min');
  });
  it('lists the last week, newest first, without today', () => {
    expect(recentTraining([day('2026-01-01'), day('2026-01-08'), day('2026-01-09'), day('2026-01-10')], '2026-01-10', false).map((d) => d.date)).toEqual(['2026-01-09', '2026-01-08']);
  });
  it('takes the latest of each scan figure', () => {
    const scan = (date: string, weightKg?: number, bodyFatPct?: number): Scan => ({ date, device: 'Hume', weightKg, bodyFatPct, postVoid: true, preFluid: true });
    expect(latestBody([scan('2026-01-01', 80, 20), scan('2026-01-05', 79)], '2026-01-10')).toEqual({ weightKg: { value: 79, date: '2026-01-05' }, bodyFatPct: { value: 20, date: '2026-01-01' } });
  });
});
