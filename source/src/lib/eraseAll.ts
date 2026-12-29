import { db } from '../db';
import { prefs } from './prefs';

/** Deletes this app's records and choices, then reloads as a first visit. */
export async function eraseAll() {
  await db.delete();
  prefs.clear();
  location.replace(location.pathname);
}
