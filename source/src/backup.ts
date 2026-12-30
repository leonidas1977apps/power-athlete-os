import { db, patchState, seedConfig, type ConfigKey } from './db';
import { toCsv } from './engine/export';
import { localDate } from './engine/dates';
import { shapeError } from './engine/shape';
import type { Daily, LabPanel, Scan } from './types';

const APP = 'power-athlete-os';
export interface Backup { app: string; version: number; kind?: 'profile'; exportedAt: string; daily: Daily[]; scans: Scan[]; labs: LabPanel[]; config: Record<string, unknown> }

/** The share sheet is the reliable way to save a file from an installed iOS web app; fall back to a download. */
export async function deliver(name: string, type: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}

export async function buildBackup(): Promise<Backup> {
  const [daily, scans, labs, config] = await Promise.all([db.daily.toArray(), db.scans.toArray(), db.labs.toArray(), db.config.toArray()]);
  return { app: APP, version: 1, exportedAt: new Date().toISOString(), daily, scans, labs, config: Object.fromEntries(config.map((c) => [c.key, c.value])) };
}

export async function exportJson() {
  const backup = await buildBackup();
  if (await deliver(`power-athlete-os-${localDate()}.backup.json`, 'application/json', JSON.stringify(backup, null, 2))) {
    await patchState({ lastBackup: localDate() });
  }
}

export async function exportCsv() {
  const [daily, scans] = await Promise.all([db.daily.toArray(), db.scans.toArray()]);
  await deliver(`power-athlete-os-logs-${localDate()}.csv`, 'text/csv', toCsv(daily, scans));
}

const isDate = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** Throws a readable message rather than writing anything half-valid. */
export function parseBackup(text: string): Backup {
  let b: Backup;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (b?.app !== APP || b.version !== 1) throw new Error('That is not an APEX backup.');
  if (![b.daily, b.scans, b.labs].every(Array.isArray) || typeof b.config !== 'object' || !b.config) throw new Error('The backup is missing sections.');
  if (!b.daily.every((d) => isDate(d?.date))) throw new Error('A daily log has no valid date.');
  if (!b.daily.every((d) => d.foods === undefined || (Array.isArray(d.foods) && d.foods.every((f) => typeof f?.id === 'string' && typeof f.name === 'string')))) throw new Error('A food diary entry is malformed.');
  if (!b.daily.every((d) => d.workout === undefined || (Array.isArray(d.workout) && d.workout.every((w) => typeof w?.id === 'string' && typeof w.name === 'string')))) throw new Error('A workout entry is malformed.');
  if (!b.scans.every((s) => isDate(s?.date) && (s.device === 'Hume' || s.device === 'BioAge'))) throw new Error('A scan has no valid date or device.');
  if (!b.labs.every((l) => typeof l?.id === 'string' && isDate(l.date) && Array.isArray(l.markers))) throw new Error('A lab panel is malformed.');
  const seed = seedConfig();
  for (const key of Object.keys(seed) as ConfigKey[]) {
    if (!(key in b.config)) continue;
    // A private profile may carry just some of the protocol; the rest stays as it is on the device.
    const value = b.kind === 'profile' && key === 'protocol' ? { ...seed.protocol, ...(b.config.protocol as object) } : b.config[key];
    const problem = shapeError(seed[key], value, key);
    if (problem) throw new Error(`Settings in the backup are malformed: ${problem}`);
  }
  const profile = (b.config.state as { profile?: { weightKg?: unknown; heightCm?: unknown; age?: unknown; health?: unknown; allergens?: unknown } } | undefined)?.profile;
  if (profile && !([profile.weightKg, profile.heightCm, profile.age].every((n) => typeof n === 'number') && Array.isArray(profile.health) && Array.isArray(profile.allergens))) throw new Error('The profile in the backup is malformed.');
  return b;
}

export async function restoreBackup(b: Backup) {
  if (b.kind === 'profile') {
    await db.transaction('rw', db.labs, db.config, async () => {
      await db.labs.bulkPut(b.labs);
      const protocol = b.config.protocol ? { ...((await db.config.get('protocol'))?.value as object), ...(b.config.protocol as object) } : undefined;
      await db.config.bulkPut(Object.entries({ ...b.config, ...(protocol && { protocol }) }).map(([key, value]) => ({ key, value })));
    });
    return;
  }
  await db.transaction('rw', db.daily, db.scans, db.labs, db.config, async () => {
    await Promise.all([db.daily.clear(), db.scans.clear(), db.labs.clear(), db.config.clear()]);
    await db.daily.bulkPut(b.daily);
    await db.scans.bulkPut(b.scans);
    await db.labs.bulkPut(b.labs);
    const seed = seedConfig();
    await db.config.bulkPut(Object.entries({ ...seed, ...b.config, labsSeeded: true }).map(([key, value]) => ({ key, value })));
  });
}
