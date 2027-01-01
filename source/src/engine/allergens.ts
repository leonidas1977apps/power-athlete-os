// Allergies and intolerances to watch for. A warning only: finding nothing never proves a food is safe.

/** Keys for the declared allergens match Open Food Facts tags. */
export const ALLERGENS: [key: string, label: string, words: string[]][] = [
  ['milk', 'Milk', ['milk', 'cheese', 'butter', 'cream', 'yoghurt', 'yogurt', 'whey', 'casein', 'mozzarella', 'parmesan', 'cheddar', 'feta', 'halloumi', 'paneer', 'ricotta', 'mascarpone', 'brie', 'camembert', 'ghee', 'custard', 'latte', 'cappuccino', 'tzatziki', 'raita', 'lasagne', 'pizza', 'cheesecake', 'milkshake', 'buttermilk', 'nutella', 'praline', 'pesto', 'caesar', 'korma', 'tiramisu', 'bakewell', 'yorkshire pudding']],
  ['eggs', 'Eggs', ['egg', 'mayonnaise', 'mayo', 'omelette', 'meringue', 'aioli', 'frittata', 'quiche', 'hollandaise', 'carbonara', 'custard', 'pancake', 'waffle', 'brioche', 'caesar', 'tiramisu', 'bakewell', 'yorkshire pudding']],
  ['gluten', 'Gluten and wheat', ['gluten', 'wheat', 'barley', 'rye', 'bread', 'pasta', 'couscous', 'soy sauce', 'cracker', 'pizza', 'sandwich', 'wrap', 'bagel', 'croissant', 'noodle', 'spaghetti', 'penne', 'macaroni', 'lasagne', 'naan', 'pitta', 'pita', 'chapati', 'roti', 'tortilla', 'toast', 'biscuit', 'cake', 'cookie', 'pastry', 'pastries', 'pie', 'muffin', 'crumpet', 'roll', 'bun', 'burger', 'semolina', 'bulgur', 'spelt', 'seitan', 'flour', 'ramen', 'udon', 'dumpling', 'crouton', 'crumble', 'pancake', 'waffle', 'brioche', 'beer', 'quiche', 'breaded', 'batter', 'caesar', 'pretzel', 'tiramisu', 'bakewell', 'gyoza', 'yorkshire pudding', 'oat', 'oatmeal', 'oatcake', 'porridge', 'flapjack', 'granola', 'muesli', 'bircher']],
  ['nuts', 'Tree nuts', ['almond', 'hazelnut', 'walnut', 'cashew', 'pecan', 'pistachio', 'macadamia', 'brazil nut', 'nut', 'marzipan', 'praline', 'frangipane', 'nutella', 'pesto', 'baklava', 'nougat', 'gianduja', 'amaretti', 'macaroon', 'macaron', 'korma', 'bakewell']],
  ['peanuts', 'Peanuts', ['peanut', 'groundnut', 'satay', 'pad thai']],
  ['fish', 'Fish', ['fish', 'salmon', 'tuna', 'cod', 'haddock', 'mackerel', 'sardine', 'anchovy', 'anchovies', 'trout', 'caesar', 'worcestershire', 'sea bass', 'seabass', 'hake', 'pollock', 'halibut', 'kipper', 'sushi', 'nam pla', 'whitebait', 'swordfish', 'plaice', 'basa', 'tilapia', 'fishcake', 'fishfinger']],
  ['crustaceans', 'Shellfish', ['prawn', 'shrimp', 'crab', 'lobster', 'crayfish', 'langoustine', 'scampi', 'paella']],
  ['molluscs', 'Molluscs', ['mussel', 'oyster', 'squid', 'calamari', 'scallop', 'clam', 'octopus', 'whelk', 'cockle', 'paella']],
  ['soybeans', 'Soya', ['soya', 'soy', 'tofu', 'edamame', 'tempeh', 'miso', 'teriyaki', 'natto', 'tamari', 'gyoza']],
  ['sesame-seeds', 'Sesame', ['sesame', 'tahini', 'hummus', 'houmous', 'halva', "za'atar"]],
  ['celery', 'Celery', ['celery', 'celeriac']],
  ['mustard', 'Mustard', ['mustard']],
  ['lupin', 'Lupin', ['lupin']],
  ['sulphur-dioxide-and-sulphites', 'Sulphites', ['sulphite', 'sulfite', 'sulphur dioxide']],
  ['lactose', 'Lactose', ['lactose', 'milk', 'cream', 'whey', 'custard', 'latte', 'cappuccino', 'milkshake', 'buttermilk']],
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

/** Phrases that contain a watch word without containing the thing itself. They are removed before matching. */
const NOT_DAIRY = /(peanut|almond|cashew|cocoa|shea|apple) butter|(coconut|almond|oat|soya|soy|rice|cashew) (milk|cream|yoghurt|yogurt)|butter beans?|cream of tartar/g;
const freeFrom = (words: string) => new RegExp(`\\b(${words})[- ]free( [a-z]+)?`, 'g');
/** Oats are gluten free only when sold that way, and the words may sit between ("gluten free porridge oats"). */
const FREE_OATS = /\bgluten[- ]free( (porridge|rolled|jumbo|whole|organic|instant|scottish|overnight|oat|oats|oatmeal|oatcakes?|milk|drink|flapjacks?|granola|muesli))+\b|\boats? \(gluten[- ]free\)/g;
/** Wheat free says nothing about oats, so an oat word after it stays. */
const WHEAT_FREE = /\bwheat[- ]free( (?!oat|porridge|flapjack|granola|muesli|bircher)[a-z]+)?/g;
const NOT: Record<string, RegExp[]> = {
  milk: [NOT_DAIRY, freeFrom('dairy|milk'), /\bvegan [a-z]+/g],
  lactose: [NOT_DAIRY, freeFrom('dairy|milk|lactose'), /\bvegan [a-z]+/g],
  eggs: [freeFrom('egg'), /\bvegan [a-z]+/g],
  gluten: [FREE_OATS, freeFrom('gluten'), WHEAT_FREE, /\b(rice|glass) noodles?\b|\b(rice|almond|coconut|corn|gram|chickpea|potato) flour\b|\bcorn tortillas?\b|\brice (cakes?|crackers?)\b|\blettuce wraps?\b|\b(cottage|shepherd'?s|fish) pie\b/g],
  nuts: [freeFrom('nut')],
};

/** What on someone's list a food declares, or mentions by name or ingredient. */
export function allergenHits(avoid: string[], food: { name: string; ingredients?: string; allergens?: string[] }): { label: string; declared: boolean }[] {
  const text = `${food.name} ${food.ingredients ?? ''}`.toLowerCase().replaceAll('’', "'");
  return avoid.flatMap((key): { label: string; declared: boolean }[] => {
    const known = resolveKey(key);
    if (food.allergens?.includes(known)) return [{ label: allergenLabel(key), declared: true }];
    // Keep the person's own word too, alongside the built-in list it stands for.
    const words = [...(ALLERGENS.find((a) => a[0] === known)?.[2] ?? []), ...(key.startsWith(CUSTOM) ? [key.slice(CUSTOM.length)] : [])];
    const haystack = (NOT[known] ?? []).reduce((t, pattern) => t.replace(pattern, ' '), text);
    const found = words.some((w) => new RegExp(`(^|[^a-z])${escape(w.toLowerCase())}(e?s)?($|[^a-z])`).test(haystack));
    return found ? [{ label: allergenLabel(key), declared: false }] : [];
  });
}
