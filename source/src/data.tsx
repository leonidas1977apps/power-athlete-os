import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, ensureSeeded, patchState, type Config } from './db';
import { evaluateTriggers } from './engine/calendar';
import { addDays, localDate } from './engine/dates';
import { prefs } from './lib/prefs';
import { dayStartHour } from './engine/targets';
import type { Daily, LabPanel, Scan } from './types';

export interface AppData extends Config { daily: Daily[]; scans: Scan[]; labs: LabPanel[]; today: string }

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
    ensureSeeded().then(() => setReady(true), (e) => setError(String(e)));
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  const data = useLiveQuery(async () => {
    if (!ready) return undefined;
    const [daily, scans, labs, config] = await Promise.all([db.daily.orderBy('date').toArray(), db.scans.toArray(), db.labs.orderBy('date').toArray(), db.config.toArray()]);
    return { daily, scans, labs, ...(Object.fromEntries(config.map((c) => [c.key, c.value])) as unknown as Config) };
  }, [ready]);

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
  if (!data?.state || !data.protocol) return fallback;
  return <Ctx.Provider value={{ ...data, today }}>{children}</Ctx.Provider>;
}
