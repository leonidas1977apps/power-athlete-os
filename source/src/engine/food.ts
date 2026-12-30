// Pure food-diary maths: portions, totals, Open Food Facts parsing and food-guide matching.
import type { FoodDb, FoodEntry } from '../types';

export interface Macros { kcal?: number; protein?: number; carbs?: number; fat?: number; sugar?: number; fibre?: number; satFat?: number; salt?: number }
export const MACROS = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'fibre', 'satFat', 'salt'] as const;

/** A food waiting to be checked before it is saved. `per100` lets the figures follow the grams. */
export interface Draft extends Macros {
  name: string;
  grams?: number;
  per100?: Macros;
  kcalLow?: number;
  kcalHigh?: number;
  ingredients?: string;
  /** Allergens the product declares, as plain words. */
  allergens?: string[];
}

const round = (n: number) => Math.round(n * 10) / 10;
const clean = (x: unknown): number | undefined => {
  const n = typeof x === 'string' ? Number(x) : x;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? round(n) : undefined;
};

export function scale(per100: Macros, grams: number): Macros {
  return Object.fromEntries(MACROS.map((k) => [k, per100[k] == null ? undefined : round((per100[k] * grams) / 100)]));
}

export function totals(entries: FoodEntry[] = []) {
  const sum = (k: (typeof MACROS)[number]) => Math.round(entries.reduce((n, e) => n + (e[k] ?? 0), 0));
  return { kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), sugar: sum('sugar'), fibre: sum('fibre'), satFat: sum('satFat'), salt: Math.round(entries.reduce((n, e) => n + (e.salt ?? 0), 0) * 10) / 10 };
}

export const isBarcode = (code: string) => /^\d{8,14}$/.test(code);

/** Turns an Open Food Facts reply into a draft, or null when the product is unknown. */
export function parseProduct(body: unknown): Draft | null {
  const p = (body as { status?: number; product?: Record<string, unknown> } | null)?.product;
  if (!p || (body as { status?: number }).status === 0) return null;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const per100: Macros = {
    kcal: clean(n['energy-kcal_100g']),
    protein: clean(n.proteins_100g),
    carbs: clean(n.carbohydrates_100g),
    fat: clean(n.fat_100g),
    sugar: clean(n.sugars_100g),
    fibre: clean(n.fiber_100g),
    satFat: clean(n['saturated-fat_100g']),
    salt: clean(n.salt_100g),
  };
  const grams = clean(p.serving_quantity) || 100;
  const brand = String(p.brands ?? '').split(',')[0].trim();
  const title = String(p.product_name_en || p.product_name || '').trim();
  return {
    name: [brand, title].filter(Boolean).join(' ') || 'Unnamed product',
    grams,
    per100,
    ...scale(per100, grams),
    ingredients: String(p.ingredients_text_en || p.ingredients_text || '') || undefined,
    allergens: Array.isArray(p.allergens_tags) ? p.allergens_tags.map((a) => String(a).replace(/^[a-z]{2}:/, '')) : undefined,
  };
}

/** Checks a photo reply before any of it is shown. */
export function parsePhoto(text: string): Draft[] {
  const items = (JSON.parse(text) as { items?: unknown }).items;
  if (!Array.isArray(items)) throw new Error('The reply had no list of foods.');
  return items.slice(0, 20).map((raw) => {
    const i = raw as Record<string, unknown>;
    const grams = clean(i.grams);
    const macros: Macros = { kcal: clean(i.kcal), protein: clean(i.protein), carbs: clean(i.carbs), fat: clean(i.fat), sugar: clean(i.sugar), fibre: clean(i.fibre), satFat: clean(i.sat_fat), salt: clean(i.salt) };
    const per100 = grams ? Object.fromEntries(MACROS.map((k) => [k, macros[k] == null ? undefined : (macros[k] / grams) * 100])) : undefined;
    return { name: String(i.name || 'Food').slice(0, 80), grams, per100, ...macros, kcalLow: clean(i.kcal_low), kcalHigh: clean(i.kcal_high), ingredients: typeof i.ingredients === 'string' && i.ingredients ? i.ingredients.slice(0, 400) : undefined };
  });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Red and amber foods from the food guide that are named in a text. A warning only: no match proves nothing. */
export function flagFoods(text: string, db: FoodDb): { name: string; red: boolean }[] {
  return db.foods
    .filter((f) => f.uml >= db.tiers.amberMin)
    .filter((f) => [f.name, ...(f.aliases ?? [])].some((w) => new RegExp(`(^|[^a-z])${escape(w.toLowerCase())}(e?s)?($|[^a-z])`).test(text.toLowerCase())))
    .map((f) => ({ name: f.name, red: f.uml >= db.tiers.redMin }));
}
