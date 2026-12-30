import { describe, expect, it } from 'vitest';
import { addFoods, parseFound, watchList } from './docImport';
import type { FoodDb, Profile } from '../types';

const reply = JSON.stringify({
  lab_name: 'Test Lab', sample_date: 'March',
  markers: [{ name: 'Ferritin', value: 40, unit: 'ug/L', min: 30, max: null }, { name: 'No value', value: null }],
  foods: [{ name: 'Kiwi', value: null, level: 'allergy' }, { name: 'Oats', value: 31, level: 'sensitivity' }, { name: 'Milk', value: null, level: 'intolerance' }],
  genes: [],
});

describe('document import', () => {
  const found = parseFound(reply);

  it('keeps only what the document gave', () => {
    expect(found.date).toBeNull();
    expect(found.markers).toEqual([{ name: 'Ferritin', value: 40, unit: 'ug/L', min: 30 }]);
  });

  it('files measured foods in the guide and allergies on the watch list', () => {
    const db = { test: '', date: '', ref: '', disclaimer: '', tiers: { redMin: 30, amberMin: 24, watchMin: 16 }, foods: [] } as FoodDb;
    expect(addFoods(db, found.foods, '2026-12-29').foods.map((f) => f.name)).toEqual(['Oats']);
    expect(watchList({ allergens: ['eggs'] } as unknown as Profile, found.foods)).toEqual(['eggs', 'custom:kiwi', 'milk']);
    // A sensitivity with no measured figure has nowhere else to go, so it is watched too.
    expect(watchList({ allergens: [] } as unknown as Profile, [{ name: 'Sesame', value: null, level: 'sensitivity' }])).toEqual(['sesame-seeds']);
  });
});
