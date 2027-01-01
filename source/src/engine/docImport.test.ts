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

it('never reuses an id when a second document is read the same day', async () => {
  const { addGenes } = await import('./docImport');
  const note = (title: string) => ({ category: 'c', title, result: 'r', genes: [], rule: '' });
  const once = addGenes({ source: '', sample: '', traits: [] }, [note('A'), note('B')], '2026-12-30');
  const twice = addGenes(once, [note('C'), note('A'), note('C')], '2026-12-30');
  expect(twice.traits.map((t) => t.title).sort()).toEqual(['A', 'B', 'C']);
  expect(new Set(twice.traits.map((t) => t.id)).size).toBe(3);
});

it('adds one DNA report to another, and groups the notes by area', async () => {
  const { addGenes, areaOf } = await import('./docImport');
  const note = (title: string, result: string, area?: string) => ({ category: 'c', title, result, genes: [], rule: '', area });
  const one = addGenes({ source: '', sample: '', traits: [] }, [note('Recovery', 'Slow', 'Fitness and recovery')], '2027-01-01');
  const two = addGenes(one, [note('Recovery', 'Low', 'Stress'), note('Salt', 'Raised', 'Nutrition')], '2027-01-01');
  expect(two.traits.map((t) => `${t.area}: ${t.title}`)).toEqual(['Fitness and recovery: Recovery', 'Stress: Recovery', 'Nutrition: Salt']);
  // Reading a report again replaces its own notes rather than doubling them.
  expect(addGenes(two, [note('Salt', 'High', 'Nutrition')], '2027-01-01').traits.map((t) => t.result)).toEqual(['Slow', 'Low', 'High']);
  expect(areaOf({ category: 'Nutrition', title: 'Recovery' })).toBe('Nutrition');
  expect(areaOf({ category: 'Imported', title: 'Tendon injury' })).toBe('Fitness and recovery');
  expect(areaOf({ category: 'Imported', title: 'Something else' })).toBe('Other');
});
