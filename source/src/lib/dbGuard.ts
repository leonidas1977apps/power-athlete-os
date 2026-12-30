// Keeps a slow or locked database from leaving the app stuck, and says where it stopped.
import { db } from '../db';

const started = Date.now();
const trail: string[] = [];
let stage = 'starting';

/** Records how far start-up got, for the report on the stuck screen. */
export function note(next: string) {
  stage = next;
  trail.push(`${((Date.now() - started) / 1000).toFixed(1)}s ${next}`);
}

const late = Symbol('late');
const within = <T,>(work: Promise<T>, ms: number): Promise<T | typeof late> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([work, new Promise<typeof late>((done) => { timer = setTimeout(() => done(late), ms); })]).finally(() => clearTimeout(timer));
};

/** Some Android browsers never answer an open request. Give up on it and ask again; the last try is left waiting. */
export async function openWithRetry(open: () => Promise<unknown>, drop: () => void, ms = 4000, tries = 3) {
  for (let attempt = 1; attempt < tries; attempt++) {
    note(`opening the database (try ${attempt})`);
    const work = open();
    work.catch(() => {}); // Dropping it makes it fail, which is expected.
    if ((await within(work, ms)) !== late) return;
    drop();
  }
  note(`opening the database (try ${tries})`);
  await open();
}

/** Closes this window's connection. The next read or save opens it again. */
export const release = () => db.close({ disableAutoOpen: false });

// One channel both asks and answers: a channel never hears itself, so a window cannot be told to close its own connection.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('athlete-os:database');
channel?.addEventListener('message', (e: MessageEvent<string>) => {
  if (e.data !== 'let-go') return;
  release();
  channel.postMessage('here');
});

/** Asks any other Apex window on this device to close its connection, and counts the answers. */
export function askOthersToLetGo(ms = 600): Promise<number> {
  if (!channel) return Promise.resolve(0);
  let answers = 0;
  const hear = (e: MessageEvent<string>) => { if (e.data === 'here') answers++; };
  channel.addEventListener('message', hear);
  channel.postMessage('let-go');
  return new Promise((done) => setTimeout(() => { channel.removeEventListener('message', hear); done(answers); }, ms));
}

const request = <T,>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });

/** Talks to the browser's database directly, so the answer does not depend on the app's own connection. */
async function probe(name: string, lines: string[]) {
  const opening = indexedDB.open(name);
  const connection = request(opening);
  const idb = await within(connection, 3000);
  if (idb === late) {
    lines.push('direct open: no answer');
    void connection.then((c) => c.close(), () => {});
    return;
  }
  lines.push(`direct open: ok (version ${idb.version})`);
  const stores = Array.from(idb.objectStoreNames);
  for (const store of stores) {
    const tx = idb.transaction(store);
    const count = await within(request(tx.objectStore(store).count()), 2000);
    if (count === late) tx.abort();
    lines.push(`read ${store}: ${count === late ? 'no answer' : `ok (${count})`}`);
  }
  if (stores.includes('config')) {
    // Asks for the right to write without writing anything.
    const tx = idb.transaction('config', 'readwrite');
    const turn = await within(request(tx.objectStore('config').count()), 2000);
    lines.push(`save access: ${turn === late ? 'held by something else' : 'ok'}`);
    if (turn === late) tx.abort();
  }
  idb.close();
}

/** Plain text for the user to copy. Holds counts and browser details only, never anything recorded. */
export async function diagnose(show: (report: string) => void): Promise<void> {
  const lines: string[] = [];
  // Each line appears as it is found, so a check that never finishes still leaves the rest to copy.
  const add = lines.push.bind(lines);
  lines.push = (...more: string[]) => { const n = add(...more); show(lines.join('\n')); return n; };
  lines.push(
    `Apex ${__VERSION__}`,
    `stopped at: ${stage}`,
    `installed app: ${matchMedia('(display-mode: standalone)').matches ? 'yes' : 'no'}`,
    `browser: ${navigator.userAgent}`,
    ...trail,
  );
  try {
    lines.push(`other Apex windows answering: ${await askOthersToLetGo()}`);
    const list = await within(indexedDB.databases?.() ?? Promise.resolve([]), 3000);
    if (list === late) lines.push('database list: no answer');
    else {
      lines.push(`databases: ${list.map((d) => `${d.name} v${d.version}`).join(', ') || 'none listed'}`);
      // Opening a database that is not there would create an empty one.
      if (list.some((d) => d.name === db.name)) await probe(db.name, lines);
    }
    const kept = await within(navigator.storage?.persisted?.() ?? Promise.resolve(false), 2000);
    lines.push(`storage protected: ${kept === late ? 'no answer' : kept ? 'yes' : 'no'}`);
  } catch (e) {
    lines.push(`check failed: ${String(e)}`);
  }
  lines.push('checks finished');
}
