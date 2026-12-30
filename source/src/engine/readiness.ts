import type { Daily, Protocol } from '../types';
import { addDays } from './dates';
import { mean } from './trends';
import { fmtSleep } from './dates';

export type Level = 'green' | 'amber' | 'red' | 'pending';
export interface Readiness { level: Level; reasons: string[]; checkedIn: boolean; highStreak: number }

const rank = { pending: 0, green: 1, amber: 2, red: 3 };

/** Consecutive logged High days ending the day before `date`. */
export function highStreak(daily: Daily[], date: string): number {
  const byDate = new Map(daily.map((d) => [d.date, d]));
  let n = 0;
  while (byDate.get(addDays(date, -(n + 1)))?.intensity === 'H') n++;
  return n;
}

export function hrvAverage(daily: Daily[], date: string): number | null {
  const from = addDays(date, -7);
  const xs = daily.filter((d) => d.date >= from && d.date < date && d.hrv != null).map((d) => d.hrv!);
  return xs.length >= 3 ? mean(xs) : null;
}

/** The most severe single rule wins. */
export function readiness(daily: Daily[], date: string, protocol: Protocol): Readiness {
  const t = protocol.readiness;
  const today = daily.find((d) => d.date === date);
  const reasons: { level: 'amber' | 'red'; text: string }[] = [];

  if (today?.sleepMin != null) {
    if (today.sleepMin < t.redSleepBelowMin) reasons.push({ level: 'red', text: `Sleep ${fmtSleep(today.sleepMin)} is under ${fmtSleep(t.redSleepBelowMin)}.` });
    else if (today.sleepMin < t.greenSleepMin) reasons.push({ level: 'amber', text: `Sleep ${fmtSleep(today.sleepMin)} is under ${fmtSleep(t.greenSleepMin)}.` });
  }
  if (today?.hrv != null) {
    const avg = hrvAverage(daily, date);
    if (today.hrv < t.redHrvBelowMs) reasons.push({ level: 'red', text: `HRV ${today.hrv} ms is under ${t.redHrvBelowMs} ms.` });
    else if (today.hrv < t.greenHrvMs) reasons.push({ level: 'amber', text: `HRV ${today.hrv} ms is under ${t.greenHrvMs} ms.` });
    else if (avg != null && today.hrv < avg * (1 - t.hrvDropTolerancePct / 100)) {
      reasons.push({ level: 'amber', text: `HRV ${today.hrv} ms is more than ${t.hrvDropTolerancePct}% below your 7-day average (${Math.round(avg)} ms).` });
    }
  }
  if (today?.charge != null) {
    if (today.charge < 25) reasons.push({ level: 'red', text: `Readiness score ${today.charge} is very low.` });
    else if (today.charge < 50) reasons.push({ level: 'amber', text: `Readiness score ${today.charge} says hold back today.` });
  }
  const streak = highStreak(daily, date);
  if (streak >= 2) reasons.push({ level: 'red', text: `${streak} consecutive High days behind you.` });
  else if (streak === 1) reasons.push({ level: 'amber', text: 'Yesterday was a High day (48 h spacing).' });

  const checkedIn = today?.sleepMin != null || today?.hrv != null || today?.charge != null;
  let level: Level = checkedIn ? 'green' : 'pending';
  for (const r of reasons) if (rank[r.level] > rank[level]) level = r.level;
  return { level, reasons: reasons.map((r) => r.text), checkedIn, highStreak: streak };
}
