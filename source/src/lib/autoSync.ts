// Brings Google Health up to date by itself, at most once an hour.
import { db, saveDaily } from '../db';
import { addDays, localDate } from '../engine/dates';
import { dayPatches } from '../engine/googleHealth';
import { newWorkouts, relabel, type Imported } from '../engine/watch';
import { demoPattern } from './demoFlag';
import { clientId, hasToken, syncHealth } from './googleHealth';
import { prefs } from './prefs';

const HOUR = 3_600_000;
export const SYNCED = 'athlete-os:synced';
const SEEN = 'athlete-os:auto-seen';
export const WORKOUT_NAME = 'athlete-os:workout-name';

export const syncDue = () => !!clientId() && !demoPattern() && Date.now() - prefs.syncedAt() > HOUR;

/** Adds workouts since the last sync. Each is offered once, so one removed by hand stays removed. */
async function addWorkouts(found: Imported[], today: string, last: number) {
  const since = addDays(last ? localDate(new Date(last)) : today, -1);
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); } catch { /* start again */ }
  const name = localStorage.getItem(WORKOUT_NAME) ?? '';
  const fresh = newWorkouts(found, await db.daily.toArray(), today).filter((w) => w.date >= since && !seen.includes(w.entry.watchId!));
  for (const date of new Set(fresh.map((w) => w.date))) {
    const stored = (await db.daily.get(date))?.workout ?? [];
    const added = fresh.filter((w) => w.date === date).map((w) => relabel({ ...w.entry, id: crypto.randomUUID() }, name));
    await saveDaily(date, { workout: [...stored, ...added] });
  }
  localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh.map((w) => w.entry.watchId!)].slice(-300)));
}

let running: Promise<boolean> | null = null;

/** `mayPrompt` lets Google open its window, which only works straight after a tap. */
export function autoSync(today: string, mayPrompt = false): Promise<boolean> {
  if (!syncDue() || !navigator.onLine || (!mayPrompt && !hasToken())) return Promise.resolve(false);
  running ??= (async () => {
    try {
      const last = prefs.syncedAt();
      const { workouts, problems: _, ...found } = await syncHealth(today, '');
      for (const { date, patch } of dayPatches(found, await db.daily.toArray()).days) await saveDaily(date, patch);
      await addWorkouts(workouts, today, last);
      prefs.setSynced();
      dispatchEvent(new Event(SYNCED));
      return true;
    } catch {
      // Quietly: the button on Today and the sync sheet are still there, and say what went wrong.
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}
