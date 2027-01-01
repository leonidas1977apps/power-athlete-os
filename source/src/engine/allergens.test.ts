import { describe, expect, it } from 'vitest';
import { allergenHits } from './allergens';

const hit = (key: string, name: string) => allergenHits([key], { name }).length > 0;

describe('allergy warnings for typed names', () => {
  it.each([
    ['peanuts', 'Chicken satay'], ['nuts', 'Green pesto pasta'], ['nuts', 'Marzipan'], ['nuts', 'Praline'], ['nuts', 'Frangipane tart'], ['nuts', 'Nutella'], ['nuts', 'Mixed nuts'],
    ['sesame-seeds', 'Hummus'], ['fish', 'Caesar salad'], ['eggs', 'Caesar salad'], ['fish', 'Worcestershire sauce'], ['gluten', 'Crackers'], ['gluten', 'Mayo sandwich'], ['eggs', 'Mayo sandwich'],
    ['gluten', 'Soy sauce'], ['milk', 'Mozzarella pizza'], ['gluten', 'Mozzarella pizza'], ['milk', 'Paneer curry'], ['milk', 'Ghee'], ['eggs', 'Meringue'],
  ])('warns about %s in "%s"', (key, name) => expect(hit(key, name)).toBe(true));
  it.each([
    ['gluten', 'Gluten free bread'], ['gluten', 'Gluten-free pasta'], ['gluten', 'Rice noodles'], ['milk', 'Dairy free yoghurt'], ['milk', 'Oat milk'], ['milk', 'Butter beans'],
    ['eggs', 'Vegan mayo'], ['nuts', 'Butternut squash'], ['nuts', 'Nutmeg'],
  ])('stays quiet about %s in "%s"', (key, name) => expect(hit(key, name)).toBe(false));
  it('still warns about the rest of a free-from dish', () => expect(hit('gluten', 'Gluten free pasta with garlic bread')).toBe(true));
  it('always trusts a declared allergen', () => expect(allergenHits(['gluten'], { name: 'Gluten free loaf', allergens: ['gluten'] })[0].declared).toBe(true));
});

describe('oats', () => {
  const gluten = (name: string) => allergenHits(['gluten'], { name }).length > 0;
  it.each(['porridge', 'Oat milk latte', 'flapjack', 'granola', 'muesli', 'overnight oats', 'wheat free oats'])('warns for %s', (f) => expect(gluten(f)).toBe(true));
  it.each(['gluten free oats', 'Gluten-free porridge oats', 'gluten free granola', 'gluten free oat milk', 'goat cheese'])('stays quiet for %s', (f) => expect(gluten(f)).toBe(false));
  it('does not treat oat milk as dairy', () => expect(allergenHits(['milk'], { name: 'oat milk' })).toEqual([]));
});
