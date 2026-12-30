// Puts invented records in, and takes them out again. Days you have recorded yourself are never touched.
import { db } from '../db';
import type { sampleMonth } from '../engine/sample';
import { prefs } from './prefs';

export async function removeSample() {
  await db.transaction('rw', db.daily, db.scans, async () => {
    await db.daily.filter((d) => !!d.sample).delete();
    await db.scans.filter((s) => !!s.sample).delete();
  });
  // Saved AI reports were written about the old figures.
  prefs.clearReports();
}

/** Replaces any earlier sample. Returns how many days were filled. */
export async function addSample({ daily, scans }: ReturnType<typeof sampleMonth>): Promise<number> {
  await removeSample();
  return db.transaction('rw', db.daily, db.scans, async () => {
    const mine = new Set((await db.daily.toArray()).map((d) => d.date));
    const weighed = new Set((await db.scans.toArray()).filter((s) => s.device === 'Hume').map((s) => s.date));
    const days = daily.filter((d) => !mine.has(d.date));
    await db.daily.bulkAdd(days);
    await db.scans.bulkAdd(scans.filter((s) => !weighed.has(s.date)));
    return days.length;
  });
}
