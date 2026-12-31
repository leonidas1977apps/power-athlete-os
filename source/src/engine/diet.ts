// Vegetarian and vegan versions of the meal order, leaving out anything the person has said they cannot eat.
import { allergenHits } from './allergens';
import type { Profile } from '../types';

export type Diet = NonNullable<Profile['diet']>;

const PROTEINS: Record<Diet, string[]> = {
  vegetarian: ['eggs', 'Greek yoghurt', 'cottage cheese', 'tofu', 'lentils', 'beans'],
  vegan: ['tofu', 'tempeh', 'lentils', 'beans', 'chickpeas', 'pea protein'],
};

export function mealLines(lines: string[], diet: Diet | undefined, allergens: string[] = []): string[] {
  if (!diet) return lines;
  const can = PROTEINS[diet].filter((name) => !allergenHits(allergens, { name }).length);
  return lines.map((line) => line.replace(/protein \([^)]*\)/i, `protein (${can.join(', ')})`));
}
