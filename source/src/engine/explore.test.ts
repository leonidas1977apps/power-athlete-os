import { describe, expect, it } from 'vitest';
import { exploreRows, GROUPS, showValue } from './explore';

const [weight, fat] = GROUPS[0].metrics;

describe('comparing measures', () => {
  const scans = [
    { date: '2026-12-01', device: 'Hume' as const, weightKg: 80, bodyFatPct: 25, postVoid: true, preFluid: true },
    { date: '2026-12-03', device: 'Hume' as const, weightKg: 78, bodyFatPct: 25, postVoid: true, preFluid: true },
    { date: '2026-12-02', device: 'BioAge' as const, weightKg: 99, postVoid: true, preFluid: true },
  ];
  const rows = exploreRows([weight, fat], [], scans, '2026-12-01', '2026-12-03');

  it('gives a row a day and keeps the two devices apart', () => {
    expect(rows.map((r) => r.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(rows[1].weightKg).toBeUndefined();
  });

  it('scales each measure within its own range, and centres a flat one', () => {
    expect(rows[0]['weightKg:scaled']).toBe(100);
    expect(rows[2]['weightKg:scaled']).toBe(0);
    expect(rows[0]['bodyFatPct:scaled']).toBe(50);
  });

  it('writes values with their units', () => {
    expect(showValue(weight, 78.25)).toBe('78.3 kg');
    expect(showValue(fat, 25)).toBe('25%');
  });
});
