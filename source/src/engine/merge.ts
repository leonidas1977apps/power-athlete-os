// Three-way merge so new app defaults reach the phone without overwriting anything edited there.
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => isEqual(x, b[i]));
  if (!isPlain(a) || !isPlain(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && isEqual(a[k], b[k]));
}

/** `base` = previous defaults, `mine` = what is stored, `next` = new defaults. Lists are compared whole. */
export function mergeDefaults(base: unknown, mine: unknown, next: unknown): unknown {
  if (isEqual(mine, base)) return next;
  if (!isPlain(base) || !isPlain(mine) || !isPlain(next)) return mine;
  const out: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(next), ...Object.keys(mine)])) {
    if (k in next && k in mine) out[k] = mergeDefaults(base[k], mine[k], next[k]);
    else if (k in next) { if (!(k in base)) out[k] = next[k]; } // new default; a key you removed stays removed
    else if (!isEqual(mine[k], base[k])) out[k] = mine[k]; // dropped upstream but you had changed it
  }
  return out;
}
