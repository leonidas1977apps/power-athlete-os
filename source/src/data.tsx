import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, ensureSeeded, patchState, type Config } from './db';
import StuckRecords from './components/StuckRecords';
import { askOthersToLetGo, note, openWithRetry, release } from './lib/dbGuard';
import { evaluateTriggers } from './engine/calendar';
import { addDays, localDate } from './engine/dates';
import { prefs } from './lib/prefs';
import { dayStartHour } from './engine/targets';
import type { Daily, LabPanel, Scan } from './types';

export interface AppData extends Config { daily: Daily[]; scans: Scan[]; labs: LabPanel[]; today: string }

/** One start-up per page, however many times React asks. */
let starting: Promise<void> | null = null;
const start = () => (starting ??= (async () => {
  await openWithRetry(() => db.open(), release);
  note('checking settings');
  await ensureSeeded();
  note('reading records');
})());

/** Set once a silent reload has been tried, so it cannot repeat. */
const RETRIED = 'athlete-os:start-retried';
const retried = () => { try { return !!sessionStorage.getItem(RETRIED); } catch { return true; } };

const Ctx = createContext<AppData | null>(null);
export const useApp = () => useContext(Ctx)!;

export function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs]);
  return now;
}

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(30_000);

  useEffect(() => {
    start().then(() => setReady(true), (e) => setError(String(e)));
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  // Pull to refresh reads everything again without reloading the page.
  const [round, setRound] = useState(0);
  useEffect(() => {
    const again = () => setRound((n) => n + 1);
    addEventListener('athlete-os:refresh', again);
    return () => removeEventListener('athlete-os:refresh', again);
  }, []);

  const data = useLiveQuery(async () => {
    if (!ready) return undefined;
    const [daily, scans, labs, config] = await Promise.all([db.daily.orderBy('date').toArray(), db.scans.toArray(), db.labs.orderBy('date').toArray(), db.config.toArray()]);
    return { daily, scans, labs, ...(Object.fromEntries(config.map((c) => [c.key, c.value])) as unknown as Config) };
  }, [ready, round]);

  // Never leave someone looking at a blank screen: offer a way on if the database is slow to answer.
  const loaded = !!(data?.state && data.protocol);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (loaded) {
      note('open');
      try { sessionStorage.removeItem(RETRIED); } catch { /* storage blocked */ }
      return setStuck(false);
    }
    // Another window may be holding the database: ask it to let go before giving up.
    const ask = setTimeout(() => void askOthersToLetGo(), 2500);
    const wait = setTimeout(() => {
      // A fresh page often gets through where the first one did not. Tried once, quietly.
      if (retried()) return setStuck(true);
      try { sessionStorage.setItem(RETRIED, '1'); } catch { return setStuck(true); }
      release();
      location.reload();
    }, 6000);
    return () => { clearTimeout(ask); clearTimeout(wait); };
  }, [loaded]);

  // Testers can move "today" forward to see later days.
  const [offset, setOffset] = useState(prefs.dayOffset);
  useEffect(() => {
    const changed = () => setOffset(prefs.dayOffset());
    addEventListener('athlete-os:day', changed);
    return () => removeEventListener('athlete-os:day', changed);
  }, []);
  const today = addDays(localDate(new Date(now.getTime() - dayStartHour(data?.state?.profile?.bedtime) * 3_600_000)), offset);

  // Milestone / Gravity Well diet breaks are scheduled whenever new weights arrive.
  useEffect(() => {
    if (!data?.state) return;
    const change = evaluateTriggers(data.scans.filter((s) => !s.sample), data.state, data.protocol, data.athlete, today);
    if (change) void patchState(change);
  }, [data, today]);

  if (error) return <p className="p-6 text-critical">Local database could not be opened: {error}. Private browsing blocks storage.</p>;
  if (!data?.state || !data.protocol) {
    if (!stuck) return fallback;
    return <StuckRecords />;
  }
  return <Ctx.Provider value={{ ...data, today }}>{children}</Ctx.Provider>;
}
