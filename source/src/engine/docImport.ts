// Checks what was read from a document and files it where the app keeps such things. Nothing is made up:
// a value the document did not give stays empty.
import type { FoodDb, Genetics, LabMarker, Profile, Trait } from '../types';
import { CUSTOM, resolveKey } from './allergens';

/** The headings DNA notes are grouped under, whichever report they came from. */
export const AREAS = ['Fitness and recovery', 'Nutrition', 'Health', 'Wellbeing', 'Stress', 'Other'] as const;
export type Area = (typeof AREAS)[number];

const GUESS: [Area, RegExp][] = [
  ['Stress', /stress|comt|warrior|strategist|resilien/],
  ['Nutrition', /nutri|diet|food|vitamin|caffeine|lactose|c(o)?eliac|gluten|carb|\bfats?\b|salt|sodium|sugar|omega/],
  ['Fitness and recovery', /fitness|sport|exercise|train|recover|muscle|power|endurance|injur|tendon|ligament|aerobic|vo2/],
  ['Wellbeing', /well.?being|sleep|chronotype|mood/],
  ['Health', /health|detox|antioxid|inflamm|cholesterol|blood/],
];

/** Notes read before areas were recorded are placed by their own wording, the category first. */
export function areaOf(t: Pick<Trait, 'area' | 'category' | 'title'>): Area {
  if (AREAS.includes(t.area as Area)) return t.area as Area;
  for (const words of [t.category, t.title]) {
    const hit = GUESS.find(([, pattern]) => pattern.test(words.toLowerCase()));
    if (hit) return hit[0];
  }
  return 'Other';
}

export interface Found {
  lab: string;
  date: string | null;
  markers: LabMarker[];
  foods: { name: string; value: number | null; level: 'allergy' | 'intolerance' | 'sensitivity' | 'fine' }[];
  genes: { category: string; title: string; result: string; genes: string[]; rule: string; about?: string; area?: string }[];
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
    genes: list(r.genes).flatMap((g) => (text(g.title) && text(g.result) ? [{ category: text(g.category, 60) || 'Imported', title: text(g.title), result: text(g.result), genes: list(g.genes).map((x) => text(x, 30)).filter(Boolean), rule: passage(g.advice), ...(text(g.about) ? { about: passage(g.about) } : {}), ...(AREAS.includes(g.area as Area) ? { area: g.area as Area } : {}) }] : [])),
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

const key = (s: string) => s.trim().toLowerCase();

/** Reports add up. A note only gives way to a newer reading of itself: the same title, in the same area or with the same result. */
export function addGenes(genetics: Genetics, found: Found['genes'], stamp: string): Genetics {
  if (!found.length) return genetics;
  const id = (g: Found['genes'][number]) => `${key(g.title)}|${areaOf(g)}`;
  const fresh = [...new Map(found.map((g) => [id(g), g])).values()];
  const replaced = (t: Trait) =>
    fresh.some((g) => key(g.title) === key(t.title) && (areaOf(g) === areaOf(t) || key(g.result) === key(t.result))) ||
    // A cut note also gives way to the whole one, even if this reading titled it differently.
    (isCut(t) && fresh.some((g) => g.rule.startsWith(t.rule.slice(0, 120))));
  const used = new Set(genetics.traits.map((t) => t.id));
  let n = 0;
  const nextId = () => { let next; do next = `import-${stamp}-${n++}`; while (used.has(next)); return next; };
  return {
    ...genetics,
    source: genetics.source || 'Imported document,',
    sample: genetics.sample || stamp,
    traits: [...genetics.traits.filter((t) => !replaced(t)), ...fresh.map((g) => ({ id: nextId(), ...g }))],
  };
}
