// Checks what was read from a document and files it where the app keeps such things. Nothing is made up:
// a value the document did not give stays empty.
import type { FoodDb, Genetics, LabMarker, Profile, Trait } from '../types';
import { CUSTOM, resolveKey } from './allergens';

export interface Found {
  lab: string;
  date: string | null;
  markers: LabMarker[];
  foods: { name: string; value: number | null; level: 'allergy' | 'intolerance' | 'sensitivity' | 'fine' }[];
  genes: { category: string; title: string; result: string; genes: string[]; rule: string; about?: string }[];
}

const text = (x: unknown, max = 200) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
/** Advice is kept whole. A runaway reply is ended at its last full sentence, never part way through a word. */
const passage = (x: unknown, max = 2000) => {
  const all = text(x, Infinity);
  if (all.length <= max) return all;
  const head = all.slice(0, max);
  const end = head.search(/[.!?](?=[^.!?]*$)/);
  return end > 0 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(' '))}…`;
};

/** Earlier builds cut advice at 400 characters and results at 120. Those notes need reading again. */
export const isCut = (t: Trait) => t.id.startsWith('import-') && ((t.rule.length >= 399 && t.rule.length <= 400 && !/[.!?…)]$/.test(t.rule)) || t.result.length === 120 || t.title.length === 120);
const number = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const list = (x: unknown) => (Array.isArray(x) ? (x as Record<string, unknown>[]) : []);

export function parseFound(reply: string): Found {
  const r = JSON.parse(reply) as Record<string, unknown>;
  const date = text(r.sample_date);
  return {
    lab: text(r.lab_name),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    markers: list(r.markers).flatMap((m): LabMarker[] => {
      const value = number(m.value);
      return text(m.name) && value != null ? [JSON.parse(JSON.stringify({ name: text(m.name), value, unit: text(m.unit, 20), min: number(m.min), max: number(m.max) }))] : [];
    }),
    foods: list(r.foods).flatMap((f) => (text(f.name) ? [{ name: text(f.name, 60), value: number(f.value) ?? null, level: (['allergy', 'intolerance', 'sensitivity'].includes(f.level as string) ? f.level : 'fine') as Found['foods'][number]['level'] }] : [])),
    genes: list(r.genes).flatMap((g) => (text(g.title) && text(g.result) ? [{ category: text(g.category, 60) || 'Imported', title: text(g.title), result: text(g.result), genes: list(g.genes).map((x) => text(x, 30)).filter(Boolean), rule: passage(g.advice), ...(text(g.about) ? { about: passage(g.about) } : {}) }] : [])),
  };
}

/** Foods that carry a measured value go into the food guide. */
export function addFoods(db: FoodDb, found: Found['foods'], date: string): FoodDb {
  const measured = found.filter((f) => f.value != null);
  if (!measured.length) return db;
  const names = new Set(measured.map((f) => f.name.toLowerCase()));
  return {
    ...db,
    date: db.date || date,
    foods: [...db.foods.filter((f) => !names.has(f.name.toLowerCase())), ...measured.map((f) => ({ name: f.name, uml: f.value!, group: 'Imported' }))],
  };
}

/** Allergies, intolerances and sensitivities without a measured figure go on the watch list that food entries are checked against. */
export function watchList(profile: Profile, found: Found['foods']): string[] {
  const keys = found.filter((f) => f.level === 'allergy' || f.level === 'intolerance' || (f.level === 'sensitivity' && f.value == null)).map((f) => {
    return resolveKey(CUSTOM + f.name.toLowerCase());
  });
  return [...new Set([...profile.allergens, ...keys])];
}

export function addGenes(genetics: Genetics, found: Found['genes'], stamp: string): Genetics {
  if (!found.length) return genetics;
  // One note per title, and an id no earlier import can already be using.
  const fresh = [...new Map(found.map((g) => [g.title.toLowerCase(), g])).values()];
  const titles = new Set(fresh.map((g) => g.title.toLowerCase()));
  const used = new Set(genetics.traits.map((t) => t.id));
  let n = 0;
  const nextId = () => { let id; do id = `import-${stamp}-${n++}`; while (used.has(id)); return id; };
  return {
    ...genetics,
    source: genetics.source || 'Imported document,',
    sample: genetics.sample || stamp,
    // A cut note also gives way to the whole one, even if this reading titled it differently.
    traits: [...genetics.traits.filter((t) => !titles.has(t.title.toLowerCase()) && !(isCut(t) && fresh.some((g) => g.rule.startsWith(t.rule.slice(0, 120))))), ...fresh.map((g) => ({ id: nextId(), ...g }))],
  };
}
