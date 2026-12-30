// Allergies and intolerances to watch for. A warning only: finding nothing never proves a food is safe.

/** Keys for the declared allergens match Open Food Facts tags. */
export const ALLERGENS: [key: string, label: string, words: string[]][] = [
  ['milk', 'Milk', ['milk', 'cheese', 'butter', 'cream', 'yoghurt', 'yogurt', 'whey', 'casein']],
  ['eggs', 'Eggs', ['egg', 'mayonnaise', 'omelette']],
  ['gluten', 'Gluten and wheat', ['gluten', 'wheat', 'barley', 'rye', 'bread', 'pasta', 'couscous']],
  ['nuts', 'Tree nuts', ['almond', 'hazelnut', 'walnut', 'cashew', 'pecan', 'pistachio', 'macadamia', 'brazil nut']],
  ['peanuts', 'Peanuts', ['peanut', 'groundnut']],
  ['fish', 'Fish', ['fish', 'salmon', 'tuna', 'cod', 'haddock', 'mackerel', 'sardine', 'anchovy', 'anchovies', 'trout']],
  ['crustaceans', 'Shellfish', ['prawn', 'shrimp', 'crab', 'lobster', 'crayfish', 'langoustine']],
  ['molluscs', 'Molluscs', ['mussel', 'oyster', 'squid', 'calamari', 'scallop', 'clam', 'octopus']],
  ['soybeans', 'Soya', ['soya', 'soy', 'tofu', 'edamame', 'tempeh']],
  ['sesame-seeds', 'Sesame', ['sesame', 'tahini']],
  ['celery', 'Celery', ['celery', 'celeriac']],
  ['mustard', 'Mustard', ['mustard']],
  ['lupin', 'Lupin', ['lupin']],
  ['sulphur-dioxide-and-sulphites', 'Sulphites', ['sulphite', 'sulfite', 'sulphur dioxide']],
  ['lactose', 'Lactose', ['lactose', 'milk', 'cream', 'whey']],
  ['onion-garlic', 'Onion and garlic', ['onion', 'garlic', 'shallot', 'leek']],
  ['caffeine', 'Caffeine', ['caffeine', 'coffee', 'espresso', 'guarana', 'matcha']],
];

export const CUSTOM = 'custom:';
export const allergenLabel = (key: string) => (key.startsWith(CUSTOM) ? key.slice(CUSTOM.length) : (ALLERGENS.find((a) => a[0] === key)?.[1] ?? key.replaceAll('-', ' ')));

/** Other names a report may use for something already on the list. */
const ALIASES: Record<string, string> = {
  dairy: 'milk', "cow's milk": 'milk', 'cows milk': 'milk', 'cow milk': 'milk', 'milk protein': 'milk', casein: 'milk',
  egg: 'eggs', 'egg white': 'eggs', 'egg yolk': 'eggs', wheat: 'gluten', coeliac: 'gluten', soy: 'soybeans', soya: 'soybeans',
  shellfish: 'crustaceans', prawns: 'crustaceans', crustacean: 'crustaceans', mollusc: 'molluscs', nut: 'nuts', 'tree nut': 'nuts',
  peanut: 'peanuts', sesame: 'sesame-seeds', sulphite: 'sulphur-dioxide-and-sulphites', sulfites: 'sulphur-dioxide-and-sulphites',
};

/** The built-in key for a typed or imported name, or the key as it was when there is none. */
export function resolveKey(key: string): string {
  if (!key.startsWith(CUSTOM)) return key;
  const word = key.slice(CUSTOM.length).toLowerCase().replaceAll('’', "'").replace(/\s+(allergy|intolerance|sensitivity)$/, '').trim();
  return ALIASES[word] ?? ALLERGENS.find(([k, label]) => k === word || label.toLowerCase() === word)?.[0] ?? key;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Plant "milks" and "butters" that hold no dairy. */
const NOT_DAIRY = /(peanut|almond|cashew|cocoa|shea|apple) butter|(coconut|almond|oat|soya|soy|rice|cashew) (milk|cream|yoghurt|yogurt)/g;

/** What on someone's list a food declares, or mentions by name or ingredient. */
export function allergenHits(avoid: string[], food: { name: string; ingredients?: string; allergens?: string[] }): { label: string; declared: boolean }[] {
  const text = `${food.name} ${food.ingredients ?? ''}`.toLowerCase();
  return avoid.flatMap((key): { label: string; declared: boolean }[] => {
    const known = resolveKey(key);
    if (food.allergens?.includes(known)) return [{ label: allergenLabel(key), declared: true }];
    // Keep the person's own word too, alongside the built-in list it stands for.
    const words = [...(ALLERGENS.find((a) => a[0] === known)?.[2] ?? []), ...(key.startsWith(CUSTOM) ? [key.slice(CUSTOM.length)] : [])];
    const haystack = known === 'milk' || known === 'lactose' ? text.replace(NOT_DAIRY, ' ') : text;
    const found = words.some((w) => new RegExp(`(^|[^a-z])${escape(w.toLowerCase())}(e?s)?($|[^a-z])`).test(haystack));
    return found ? [{ label: allergenLabel(key), declared: false }] : [];
  });
}
