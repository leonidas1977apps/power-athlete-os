// Guards hand-edited or imported settings so a typo cannot brick the app.
const OPEN_MAPS = new Set(['protocol.sessions']);

const kind = (v: unknown) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);

/** Returns a description of the first mismatch with the seed's shape, or null. */
export function shapeError(seed: unknown, value: unknown, path: string): string | null {
  if (seed === null || value === null) {
    // Nullable fields: the seed's null accepts a number or object, and state may be reset to null.
    return null;
  }
  if (kind(seed) !== kind(value)) return `${path} should be a ${kind(seed)}.`;
  if (Array.isArray(seed)) {
    if (!seed.length) return null;
    const items = value as unknown[];
    if (typeof seed[0] !== 'object') {
      const bad = items.findIndex((x) => typeof x !== typeof seed[0]);
      return bad < 0 ? null : `${path}[${bad}] should be a ${typeof seed[0]}.`;
    }
    const required = Object.keys(seed[0] as object).filter((k) => seed.every((s) => k in (s as object)));
    for (let i = 0; i < items.length; i++) {
      const item = items[i] as Record<string, unknown>;
      if (kind(item) !== 'object') return `${path}[${i}] should be an object.`;
      for (const k of required) {
        const problem = k in item ? shapeError((seed[0] as Record<string, unknown>)[k], item[k], `${path}[${i}].${k}`) : `${path}[${i}].${k} is missing.`;
        if (problem) return problem;
      }
    }
    return null;
  }
  if (typeof seed === 'object') {
    const v = value as Record<string, unknown>;
    for (const [k, s] of Object.entries(seed as Record<string, unknown>)) {
      if (!(k in v)) return `${path}.${k} is missing.`;
      const problem = shapeError(s, v[k], `${path}.${k}`);
      if (problem) return problem;
    }
    if (OPEN_MAPS.has(path)) {
      const sample = Object.values(seed as Record<string, unknown>)[0];
      for (const [k, x] of Object.entries(v)) {
        const problem = shapeError(sample, x, `${path}.${k}`);
        if (problem) return problem;
      }
    }
  }
  return null;
}
