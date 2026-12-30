import { describe, expect, it } from 'vitest';
import { demoData } from './demo';

describe('demo data', () => {
  for (const pattern of ['onTrack', 'offPlan'] as const) {
    it(`fills every kind of record for ${pattern}`, () => {
      let s = 7;
      const d = demoData({ pattern, today: '2026-12-30', waterGoal: 2500, supplementIds: ['a', 'b'], random: () => (s = (s * 16807) % 2147483647) / 2147483647 });
      const daily = d.daily as unknown as Record<string, unknown>[];
      for (const key of ['foods', 'water', 'workout', 'mood', 'journal', 'hrv', 'sleepMin', 'sleepScore', 'rhr', 'lumen', 'symptoms', 'intensity', 'maxHr', 'saunaMin', 'remSleepMin', 'deepSleepMin', 'restfulSleepMin', 'charge', 'adherence', 'calories', 'proteinG', 'taken']) {
        expect(daily.some((x) => x[key] != null), key).toBe(true);
      }
      for (const key of ['weightKg', 'bodyFatPct', 'leanMassKg', 'bodyWaterPct', 'visceralFat', 'fatMassKg', 'muscleKg', 'ecwL', 'icwL'] as const) expect(d.scans.every((x) => x[key]! > 0), key).toBe(true);
      expect(new Set(d.scans.map((x) => x.device))).toEqual(new Set(['Hume', 'BioAge']));
      expect(d.daily.at(-1)!.date).toBe('2026-12-30');
      expect(new Set(d.daily.map((x) => x.date)).size).toBe(d.daily.length);
    });
  }
});
