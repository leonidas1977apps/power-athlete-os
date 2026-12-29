import { parseProduct, type Draft } from '../engine/food';

const FIELDS = 'product_name,product_name_en,brands,nutriments,serving_quantity,ingredients_text,ingredients_text_en,allergens_tags';

/** Sends the barcode number, and nothing else from the app, to Open Food Facts. */
export async function lookupBarcode(code: string): Promise<Draft | null> {
  let res: Response;
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, { signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('Could not reach Open Food Facts. Check your connection, or add the food by hand.');
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Open Food Facts is busy. Try again in a minute, or add the food by hand.');
  return parseProduct(await res.json());
}
