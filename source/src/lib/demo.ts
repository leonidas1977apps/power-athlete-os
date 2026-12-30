// Demo mode keeps its made-up records in a database of its own, so real ones are never read, mixed in or changed.
import Dexie from 'dexie';
import { AthleteDb, db, DEMO_DB, seedConfig } from '../db';
import { demoData } from '../engine/demo';
import type { Pattern } from '../engine/sample';
import { DEFAULT_GOAL } from '../engine/water';
import { DEMO_KEY, demoPattern } from './demoFlag';
import { prefs } from './prefs';

export { demoPattern };

/** Stand-in progress pictures: plain drawn figures, plainly labelled. */
async function picture(width: number, date: string): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 480;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.fillStyle = '#26303d';
  c.fillRect(0, 0, 360, 480);
  c.fillStyle = '#8b98ab';
  c.beginPath();
  c.arc(180, 110, 48, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.roundRect(180 - width / 2, 170, width, 180, 50);
  c.fill();
  c.fillRect(180 - width / 3, 330, width / 4, 120);
  c.fillRect(180 + width / 12, 330, width / 4, 120);
  c.fillStyle = '#f3f6fa';
  c.font = 'bold 24px system-ui';
  c.textAlign = 'center';
  c.fillText(`DEMO ${date}`, 180, 40);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
}

export async function startDemo(pattern: Pattern, today: string) {
  const seed = seedConfig();
  const supplementIds = seed.supplements.blocks.flatMap((b) => b.items.filter((i) => i.enabled !== false && i.modes.includes('fed')).map((i) => i.id));
  const d = demoData({ pattern, today, waterGoal: prefs.waterGoal() || DEFAULT_GOAL, supplementIds });
  const pictures = await Promise.all(d.scans.filter((s) => s.device === 'BioAge').slice(0, 3).map(async (s, n) => ({ id: `demo-photo-${n}`, date: s.date, image: await picture(pattern === 'onTrack' ? 150 - n * 14 : 160 + n * 6, s.date) })));

  // Leave the demo database we are in before rebuilding it.
  if (demoPattern()) db.close();
  await Dexie.delete(DEMO_DB);
  const demo = new AthleteDb(DEMO_DB);
  const config = {
    ...seed,
    state: { ...seed.state, ...d.state },
    athlete: { ...seed.athlete, ...d.athlete },
    genetics: d.genetics,
    foods: { ...seed.foods, ...d.foods },
  };
  await demo.config.bulkPut([...Object.entries(config).map(([key, value]) => ({ key, value })), { key: 'labsSeeded', value: true }]);
  await demo.daily.bulkPut(d.daily);
  await demo.scans.bulkPut(d.scans);
  await demo.labs.bulkPut(d.labs);
  await demo.photos.bulkPut(pictures.flatMap((p) => (p.image ? [{ ...p, image: p.image }] : [])));
  demo.close();

  localStorage.setItem(DEMO_KEY, pattern);
  prefs.setDayOffset(0);
  location.replace(`${location.pathname}#today`);
  location.reload();
}

export async function exitDemo() {
  localStorage.removeItem(DEMO_KEY);
  db.close();
  await Dexie.delete(DEMO_DB);
  prefs.setDayOffset(0);
  location.replace(`${location.pathname}#today`);
  location.reload();
}
