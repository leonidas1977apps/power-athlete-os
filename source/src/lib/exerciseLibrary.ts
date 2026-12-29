// The open "Free Exercise DB" (public domain), fetched only when asked for. Names and types are kept; nothing is sent.
import { EXERCISES, type Suggestion } from '../content/exercises';

const URL_ = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const STORE = 'athlete-os:exercises';

export const parseLibrary = (data: unknown): Suggestion[] =>
  (Array.isArray(data) ? data : []).flatMap((e) => (typeof e?.name === 'string' && e.name ? [{ name: e.name.slice(0, 80), kind: e.category === 'cardio' ? ('cardio' as const) : ('strength' as const) }] : []));

export function downloaded(): Suggestion[] {
  try {
    return parseLibrary(JSON.parse(localStorage.getItem(STORE) ?? '[]').map((x: [string, number]) => ({ name: x[0], category: x[1] ? 'cardio' : '' })));
  } catch {
    return [];
  }
}

export const library = () => [...downloaded(), ...EXERCISES];

export async function getLibrary(): Promise<number> {
  const response = await fetch(URL_).catch(() => null);
  if (!response?.ok) throw new Error('The library could not be fetched. Check your connection.');
  const list = parseLibrary(await response.json());
  if (!list.length) throw new Error('The library was not in the expected form.');
  localStorage.setItem(STORE, JSON.stringify(list.map((e) => [e.name, e.kind === 'cardio' ? 1 : 0])));
  return list.length;
}
