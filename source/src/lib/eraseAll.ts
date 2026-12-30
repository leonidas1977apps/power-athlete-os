import Dexie from 'dexie';
import { db, DEMO_DB, REAL_DB } from '../db';
import { prefs } from './prefs';

/** Deletes this app's records and choices, then reloads as a first visit. */
export async function eraseAll() {
  db.close();
  await Promise.all([REAL_DB, DEMO_DB].map((name) => Dexie.delete(name)));
  prefs.clear();
  sessionStorage.clear();
  location.replace(location.pathname);
}
