// The key lives in its own local storage entry so that it never ends up in a backup file.
const KEY = 'athlete-os:anthropic-key';
const MODEL = 'athlete-os:photo-model';

export const MODELS = [
  { id: 'claude-opus-5-6', label: 'Claude Opus 5.6 (most capable)' },
  { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6 (cheaper)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest)' },
];

export const getKey = () => localStorage.getItem(KEY) ?? '';
export const setKey = (k: string) => (k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY));
export const getModel = () => MODELS.find((m) => m.id === localStorage.getItem(MODEL))?.id ?? MODELS[0].id;
export const setModel = (id: string) => localStorage.setItem(MODEL, id);
