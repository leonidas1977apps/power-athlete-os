// Loaded only when a photo is estimated.
import { parsePhoto, type Draft } from '../engine/food';
import { askClaude } from './claude';
import { base64, toJpeg } from './image';

const number = { type: 'number' };
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'grams', 'kcal', 'kcal_low', 'kcal_high', 'protein', 'carbs', 'fat', 'sugar', 'fibre', 'sat_fat', 'salt'],
        properties: { name: { type: 'string' }, grams: number, kcal: number, kcal_low: number, kcal_high: number, protein: number, carbs: number, fat: number, sugar: number, fibre: number, sat_fat: number, salt: number },
      },
    },
  },
};

const PROMPT = `This is a photo of a meal for a personal food diary. List each distinct food or drink you can see, with a British English name. For each, estimate the portion in grams and its kilocalories, then protein, carbohydrate, fat, total sugars, fibre, saturated fat and salt in grams. Include cooking oil, butter or sauce as separate items when there are visible signs of them. Give kcal_low and kcal_high as an honest range that reflects how unsure you are about the portion. If there is no food in the photo, return an empty list.`;

export async function estimatePhoto(file: File): Promise<Draft[]> {
  const data = await base64(await toJpeg(file));
  const reply = await askClaude([{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: PROMPT }], SCHEMA);
  try {
    return parsePhoto(reply);
  } catch {
    throw new Error('The reply could not be read. Try again.');
  }
}
