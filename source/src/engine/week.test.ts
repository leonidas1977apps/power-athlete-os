import { describe, expect, it } from 'vitest';
import { weekSummary } from './week';
import type { Daily, Scan } from '../types';

const food = (id: string, kcal: number) => ({ id, name: id, source: 'manual' as const, kcal, protein: 10 });

describe('weekSummary', () => {
  const daily: Daily[] = [
    { date: '2026-12-22', foods: [food('old', 999)] }, // outside the seven days
    { date: '2026-12-23', foods: [food('a', 500)], intensity: 'H', sleepMin: 420 },
    { date: '2026-12-29', foods: [food('b', 700), food('c', 300)], intensity: 'L', sleepMin: 480 },
  ];
  const scan = (date: string, weightKg: number): Scan => ({ date, device: 'Hume', weightKg, postVoid: true, preFluid: true });
  const w = weekSummary(daily, [scan('2026-12-29', 79.2), scan('2026-12-23', 80)], '2026-12-29');

  it('adds up the last seven days only, averaging over days with food', () => {
    expect(w.days.map((d) => d.date)[0]).toBe('2026-12-23');
    expect(w.total.kcal).toBe(1500);
    expect(w.foodDays).toBe(2);
    expect(w.average.kcal).toBe(750);
  });

  it('reports training, sleep and weight change', () => {
    expect(w.sessions).toEqual({ L: 1, M: 0, H: 1 });
    expect(w.sleepMin).toBe(450);
    expect(w.weight?.change).toBe(-0.8);
  });
});
