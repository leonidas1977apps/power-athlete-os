// Takes out the invented records an earlier version mixed into your own. Days you recorded yourself are never touched.
import { db } from '../db';
import { prefs } from './prefs';

export async function removeSample() {
  await db.transaction('rw', db.daily, db.scans, async () => {
    await db.daily.filter((d) => !!d.sample).delete();
    await db.scans.filter((s) => !!s.sample).delete();
  });
  // Saved AI reports were written about the old figures.
  prefs.clearReports();
}

