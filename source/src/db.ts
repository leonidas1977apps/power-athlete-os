import Dexie, { type Table } from 'dexie';
import athlete from './seed/athlete.json';
import genetics from './seed/genetics.json';
import foods from './seed/foods.json';
import labs from './seed/labs.json';
import supplements from './seed/supplements.json';
import protocol from './seed/protocol.json';
import { demoPattern } from './lib/demoFlag';
import { localDate, mondayOf } from './engine/dates';
import { isEqual, mergeDefaults } from './engine/merge';
import type { AppState, Athlete, Daily, FoodDb, Genetics, LabPanel, Photo, Protocol, Scan, Supplements } from './types';

export interface Config { athlete: Athlete; genetics: Genetics; foods: FoodDb; supplements: Supplements; protocol: Protocol; state: AppState }
export type ConfigKey = keyof Config;

export const defaultState = (): AppState => ({
  programmeStart: mondayOf(localDate()),
  rehabLower: false,
  rehabUpper: false,
  dietBreaks: [],
  triggered: [],
  extraDeloadWeeks: [],
  activeFast: null,
  lastFast: null,
  lastBackup: null,
});

export const seedConfig = (): Config => structuredClone({
  athlete: athlete as Athlete,
  genetics: genetics as Genetics,
  foods: foods as FoodDb,
  supplements: supplements as unknown as Supplements,
  protocol: protocol as unknown as Protocol,
  state: defaultState(),
});

export const REAL_DB = 'power-athlete-os';
export const DEMO_DB = `${REAL_DB}-demo`;

export class AthleteDb extends Dexie {
  daily!: Table<Daily, string>;
  scans!: Table<Scan, [string, string]>;
  labs!: Table<LabPanel, string>;
  config!: Table<{ key: string; value: unknown }, string>;
  photos!: Table<Photo, string>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ daily: 'date', scans: '[date+device], date', labs: 'id, date', config: 'key' });
    this.version(2).stores({ photos: 'id, date' });
  }
}

export const db = new AthleteDb(demoPattern() ? DEMO_DB : REAL_DB);

type Row = { key: string; value: unknown };

/** What a newer build still has to fill in, given what is stored. Fills only what is missing, so edits survive every update. */
export function pendingSeed(stored: Map<string, unknown>): { rows: Row[]; labs: boolean } {
  const rows: Row[] = [];
  for (const [key, next] of Object.entries(seedConfig())) {
    const mine = stored.get(key);
    if (key === 'state') {
      // Only a brand new install starts with athlete tracking off; anyone updating keeps what they had.
      if (mine === undefined) rows.push({ key, value: { ...(next as AppState), extras: false } });
      continue;
    }
    // `seed:<key>` remembers the defaults last applied, so a newer build can update whatever was never edited.
    const applied = stored.get(`seed:${key}`);
    // Body targets belong to the person. A newer build never rewrites them.
    const base = key === 'athlete' && mine !== undefined ? undefined : applied;
    const value = mine === undefined ? next : base === undefined ? mine : mergeDefaults(base, mine, next);
    if (!isEqual(mine, value)) rows.push({ key, value });
    if (!isEqual(applied, next)) rows.push({ key: `seed:${key}`, value: next });
  }
  const seeded = stored.has('labsSeeded');
  if (!seeded) rows.push({ key: 'labsSeeded', value: true });
  return { rows, labs: !seeded };
}

export async function ensureSeeded() {
  const due = async () => pendingSeed(new Map((await db.config.toArray()).map((r) => [r.key, r.value])));
  // Look first. Most starts have nothing to write, and asking to write can wait behind anything else using the database.
  if (!(await db.transaction('r', db.config, due)).rows.length) return;
  await db.transaction('rw', db.config, db.labs, async () => {
    const todo = await due();
    if (todo.labs) await db.labs.bulkPut(labs as LabPanel[]);
    await db.config.bulkPut(todo.rows);
  });
}

export const saveConfig = <K extends ConfigKey>(key: K, value: Config[K]) => db.config.put({ key, value });

export async function patchState(patch: Partial<AppState>) {
  await db.transaction('rw', db.config, async () => {
    const row = await db.config.get('state');
    await db.config.put({ key: 'state', value: { ...defaultState(), ...(row?.value as AppState), ...patch } });
  });
}

/** Merge a partial day; an `undefined` value clears that field. */
export async function saveDaily(date: string, patch: Partial<Daily>) {
  await db.transaction('rw', db.daily, async () => {
    const next: Record<string, unknown> = { ...(await db.daily.get(date)), ...patch, date };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    await db.daily.put(next as unknown as Daily);
  });
}
