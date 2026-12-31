import { describe, expect, it } from 'vitest';
import type { Genetics, Profile, Trait } from '../types';
import { dietShares, dnaEffects, dnaPlan, unusedNotes } from './dnaPlan';
import { addGenes, isCut, parseFound } from './docImport';
import { targets } from './targets';
import { dayPlan } from './plan';
import protocol from '../seed/protocol.json';
import type { AppState, Protocol } from '../types';

const note = (title: string, result: string, rule = ''): Trait => ({ id: title, category: 'Test', title, result, genes: [], rule });
const report: Genetics = {
  source: 'Made up', sample: 'x',
  traits: [
    note('Recovery speed', 'Slow', 'Leave two days between hard efforts.'),
    note('Injury risk', 'High'),
    note('Warrior or strategist', 'Warrior'),
    note('Chronotype', 'Evening type'),
    note('Carbohydrate sensitivity', 'Raised', 'Keep carbohydrate near 40% of energy.'),
    note('Saturated fat sensitivity', 'Medium', 'Saturated fat under 8% of energy.'),
    note('Vitamin D', 'Low'),
  ],
};
const adult: Profile = { age: 40, sex: 'male', heightCm: 180, weightKg: 80, targetKg: 80, goal: 'fitness', experience: 'regular', dayJob: 'seated', sessions: 3, minutes: 45, pace: 0.5, health: [], allergens: [], bedtime: '23:00', eating: 'open' } as Profile;

describe('what a DNA report changes', () => {
  it('reads only what a note actually says', () => {
    const plan = dnaPlan(report);
    expect(plan.spacing).toBe('Recovery speed: Slow');
    expect(plan.tendons).toBe('Injury risk: High');
    expect(plan.pain).toBeUndefined(); // a warrior result is not a lower pain threshold
    expect(plan.late).toBe('Chronotype: Evening type');
    expect(plan.carbs?.pct).toBe(40);
    expect(plan.satFat?.pct).toBe(8);
    expect(plan.salt).toBeUndefined();
    expect(dnaPlan({ ...report, traits: [note('Recovery speed', 'Fast')] })).toEqual({});
  });

  it('holds carbs to the named share without changing the energy', () => {
    const usual = targets(adult);
    const t = targets(adult, { shares: dietShares(report, adult) });
    expect(t.kcal).toBe(usual.kcal);
    expect(t.carbs).toBeLessThanOrEqual(Math.round((t.kcal * 0.4) / 4));
    expect(t.fat).toBeGreaterThan(usual.fat);
    expect(t.satFat).toBe(Math.round((t.kcal * 0.08) / 9));
  });

  it('leaves eating targets alone where a care team should decide', () => {
    expect(dietShares(report, { ...adult, age: 16 })).toEqual({});
    expect(dietShares(report, { ...adult, health: ['diabetes'] })).toEqual({});
    expect(dnaEffects(report, { ...adult, age: 16 }).food).toEqual([]);
  });

  it('eases a second hard day and says why', () => {
    const p = protocol as unknown as Protocol;
    const hardTwice = { ...p, schedule: p.schedule.map((s) => ({ ...s, session: 'A', intensity: 'H' as const })) };
    const state: AppState = { programmeStart: '2026-01-05', rehabLower: false, rehabUpper: false, dietBreaks: [], triggered: [], extraDeloadWeeks: [], activeFast: null, lastFast: null, lastBackup: null };
    const plain = dayPlan('2026-01-07', { state, protocol: hardTwice });
    const shaped = dayPlan('2026-01-07', { state, protocol: hardTwice, genetics: report });
    expect(plain.intensity).toBe('H');
    expect(shaped.intensity).toBe('M');
    expect(shaped.dna.map((e) => e.from)).toContain('Recovery speed: Slow');
    expect(plain.dna).toEqual([]);
  });

  it('names the notes that change nothing', () => {
    const { training, food } = dnaEffects(report, adult);
    expect(unusedNotes(report, [...training, ...food].map((e) => e.from))).toContain('Vitamin D');
  });
});

describe('long notes from a document', () => {
  const long = `${'A sentence about training each week. '.repeat(20)}The end.`;
  const read = (advice: string) => parseFound(JSON.stringify({ genes: [{ title: 'Pace', result: 'Steady', advice }] })).genes;

  it('keeps the whole note', () => {
    expect(read(long)[0].rule).toBe(long);
    expect(read('Short words. '.repeat(400))[0].rule.endsWith('.')).toBe(true);
  });

  it('spots a note an earlier build cut, and replaces it when read again', () => {
    const cut = { ...note('Pacing', 'Steady', long.slice(0, 400)), id: 'import-1' };
    expect(isCut(cut)).toBe(true);
    expect(isCut({ ...cut, rule: long })).toBe(false);
    const after = addGenes({ source: '', sample: '', traits: [cut] }, read(long), '2026-01-01');
    expect(after.traits.map((t) => t.title)).toEqual(['Pace']);
  });
});
