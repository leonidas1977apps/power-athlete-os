import { describe, expect, it } from 'vitest';
import { flagFoods, isBarcode, parsePhoto, parseProduct, scale, totals } from './food';
import type { FoodDb } from '../types';

describe('food diary', () => {
  it('scales figures with the portion and keeps unknowns unknown', () => {
    expect(scale({ kcal: 200, protein: 10 }, 50)).toMatchObject({ kcal: 100, protein: 5 });
  });

  it('adds up a day', () => {
    expect(totals([{ id: '1', name: 'a', source: 'manual', kcal: 100.4, protein: 9 }, { id: '2', name: 'b', source: 'manual', kcal: 50 }])).toMatchObject({ kcal: 150, protein: 9, carbs: 0, fat: 0 });
    expect(totals()).toMatchObject({ kcal: 0, sugar: 0, salt: 0 });
  });

  it('reads a product and uses its serving size', () => {
    const d = parseProduct({ status: 1, product: { product_name: 'Yoghurt', brands: 'Acme,Other', serving_quantity: '150', nutriments: { 'energy-kcal_100g': 60, proteins_100g: '10' } } })!;
    expect([d.name, d.grams, d.kcal, d.protein, d.fat]).toEqual(['Acme Yoghurt', 150, 90, 15, undefined]);
  });

  it('returns nothing for an unknown product', () => {
    expect(parseProduct({ status: 0 })).toBeNull();
    expect(parseProduct(null)).toBeNull();
  });

  it('checks barcodes', () => {
    expect(isBarcode('5000112637922')).toBe(true);
    expect(isBarcode('12ab')).toBe(false);
  });

  it('reads a photo reply and drops nonsense numbers', () => {
    const [d] = parsePhoto(JSON.stringify({ items: [{ name: 'Rice', grams: 200, kcal: 260, protein: -3, carbs: 56, fat: 1, kcal_low: 220, kcal_high: 330 }] }));
    expect([d.name, d.kcal, d.protein, d.kcalHigh, d.per100?.kcal]).toEqual(['Rice', 260, undefined, 330, 130]);
    expect(() => parsePhoto('{"foo":1}')).toThrow();
    expect(parsePhoto(JSON.stringify({ items: [{ name: 'Pesto', ingredients: 'basil, pine nuts' }] }))[0].ingredients).toBe('basil, pine nuts');
  });

  it('flags red and amber foods by whole word', () => {
    const db = { tiers: { redMin: 30, amberMin: 24, watchMin: 16 }, foods: [{ name: 'Egg', uml: 40, group: '' }, { name: 'Oat', uml: 25, group: '' }, { name: 'Rice', uml: 0, group: '' }] } as unknown as FoodDb;
    expect(flagFoods('Rolled oats, eggs, rice', db)).toEqual([{ name: 'Egg', red: true }, { name: 'Oat', red: false }]);
    expect(flagFoods('Eggplant and goat cheese', db)).toEqual([]);
  });
});
