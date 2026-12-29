// Loaded only when a photo is estimated.
import Anthropic from '@anthropic-ai/sdk';
import { parsePhoto, type Draft } from '../engine/food';
import { getKey, getModel } from './aiSettings';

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

/** Shrinks the photo before it leaves the phone: cheaper, faster and without its location data. */
async function toJpeg(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const ratio = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}

export async function estimatePhoto(file: File): Promise<Draft[]> {
  const data = await toJpeg(file);
  const model = getModel();
  // The key is the user's own, typed on their own device, so a direct browser call is intended.
  const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
  // A declined request is retried on another model. The small Haiku model has no such option.
  const fallback = model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
  try {
    const response = await client.beta.messages.create({
      ...fallback,
      model,
      max_tokens: 8000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }, { type: 'text', text: PROMPT }] }],
    });
    if (response.stop_reason !== 'end_turn') throw new Error('The estimate did not finish. Try again, or add the food by hand.');
    return parsePhoto(response.content.map((b) => (b.type === 'text' ? b.text : '')).join(''));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('That API key was not accepted. Check it under Plan.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Your API account is not allowed to use this model. Pick another under Plan.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('The service is rate limiting you, or your spend limit is reached.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Could not reach the service. Check your connection.');
    if (e instanceof Anthropic.APIError) throw new Error(`The service returned an error (${e.status}). ${e.message}`.slice(0, 200));
    if (e instanceof SyntaxError) throw new Error('The reply could not be read. Try again.');
    throw e;
  }
}
