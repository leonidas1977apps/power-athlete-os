import { describe, expect, it } from 'vitest';
import { dnaAdvice, dnaCautions, dnaCutoff } from './dna';
import { allergenHits, resolveKey } from './allergens';
import type { Genetics, Trait } from '../types';

const trait = (title: string, result: string, rule = '', genes: string[] = []): Trait => ({ id: title, category: 'Test', title, result, rule, genes });
const report = (...traits: Trait[]): Genetics => ({ source: '', sample: '', traits });
const limits = { noCalorieCut: false, noFasting: false, hideNumbers: false, under18: false, healthyWeight: true };

describe('DNA cautions', () => {
  it('adds a caution only for a concerning result, and never repeats a declared one', () => {
    const g = report(trait('Lactose', 'Likely intolerant'), trait('Coeliac predisposition', 'High'));
    expect(dnaCautions(g).map((c) => c.key)).toEqual(['lactose', 'gluten']);
    expect(dnaCautions(g, ['gluten']).map((c) => c.key)).toEqual(['lactose']);
    expect(dnaCautions(report(trait('Lactose', 'Tolerant'), trait('Coeliac predisposition', 'Low risk')))).toEqual([]);
  });

  it('only brings the caffeine cut-off forward', () => {
    const g = report(trait('Caffeine and sleep', 'Higher sensitivity', 'No caffeine after 12:00.'));
    expect(dnaCutoff('15:00', g).time).toBe('12:00');
    expect(dnaCutoff('11:00', g).time).toBe('11:00');
    expect(dnaCutoff('01:00', g).time).toBe('01:00');
    expect(dnaCutoff('15:00', report(trait('Caffeine', 'Fast'))).time).toBe('15:00');
  });

  it('quotes advice within the health limits', () => {
    const g = report(trait('Salt sensitivity', 'Raised', 'Go easy on salt.'), trait('Diet', 'Lower carb', 'Try fasting twice a week.'), trait('Vitamin D', 'Higher', 'Take 1,000 IU.'));
    expect(dnaAdvice(g, { ...limits, noFasting: true }).map((a) => a.title)).toEqual(['Salt sensitivity']);
    expect(dnaAdvice(g, { ...limits, under18: true })).toEqual([]);
  });
});

describe('allergy names from documents', () => {
  it('uses the full word list for other names', () => {
    expect(resolveKey('custom:dairy')).toBe('milk');
    expect(resolveKey("custom:cow's milk")).toBe('milk');
    expect(allergenHits(['custom:dairy'], { name: 'Cheese toastie' })).toHaveLength(1);
    expect(allergenHits(['custom:egg'], { name: 'x', allergens: ['eggs'] })[0].declared).toBe(true);
    expect(allergenHits(['custom:dairy'], { name: 'Oat milk' })).toHaveLength(0);
    expect(allergenHits(['custom:kiwi'], { name: 'Kiwi slices' })).toHaveLength(1);
  });
});
