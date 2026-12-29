import type { Daily, Scan } from '../types';
import { addDays, diffDays } from './dates';

export interface Point { date: string; value: number }
export const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Mean of the readings in the `days` calendar days ending on `end`. */
export function movingAverage(points: Point[], end: string, days = 7, minPoints = 1): number | null {
  const from = addDays(end, -(days - 1));
  const xs = points.filter((p) => p.date >= from && p.date <= end).map((p) => p.value);
  return xs.length >= minPoints ? mean(xs) : null;
}

export const DELTA_METRICS = [
  { key: 'weightKg', label: 'Weight', unit: 'kg' },
  { key: 'bodyFatPct', label: 'Body fat', unit: '%' },
  { key: 'leanMassKg', label: 'Lean mass', unit: 'kg' },
  { key: 'visceralFat', label: 'Visceral fat', unit: '' },
] as const;

/** Hume minus BioAge for each BioAge scan with a Hume scan within a day, averaged over the last `n` pairs. */
export function calibrationDelta(scans: Scan[], n = 5) {
  const hume = scans.filter((s) => s.device === 'Hume');
  const bio = scans.filter((s) => s.device === 'BioAge').sort((a, b) => a.date.localeCompare(b.date));
  return DELTA_METRICS.map((m) => {
    const pairs = bio.flatMap((b) => {
      if (b[m.key] == null) return [];
      const near = hume
        .filter((h) => h[m.key] != null && Math.abs(diffDays(h.date, b.date)) <= 1)
        .sort((x, y) => Math.abs(diffDays(x.date, b.date)) - Math.abs(diffDays(y.date, b.date)))[0];
      return near ? [{ date: b.date, delta: near[m.key]! - b[m.key]! }] : [];
    });
    const recent = pairs.slice(-n);
    const avg = mean(recent.map((p) => p.delta));
    return { ...m, pairs: recent.length, latest: pairs.at(-1) ?? null, average: avg == null ? null : round(avg) };
  });
}

/** Body water under the threshold on the same day lean mass fell against the previous scan from that device. */
export function hydrationDistortion(scans: Scan[], date: string, alertBelowPct: number): Scan | null {
  for (const s of scans.filter((x) => x.date === date)) {
    if (s.bodyWaterPct == null || s.leanMassKg == null || s.bodyWaterPct >= alertBelowPct) continue;
    const prev = scans
      .filter((p) => p.device === s.device && p.date < date && p.leanMassKg != null)
      .sort((a, b) => a.date.localeCompare(b.date))
      .at(-1);
    if (prev && s.leanMassKg < prev.leanMassKg!) return s;
  }
  return null;
}

export function pearson(pairs: [number, number][]): number | null {
  if (pairs.length < 5) return null;
  const mx = mean(pairs.map((p) => p[0]))!;
  const my = mean(pairs.map((p) => p[1]))!;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pairs) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Average HRV on the morning after each training intensity. */
export function nextDayHrv(daily: Daily[]) {
  const byDate = new Map(daily.map((d) => [d.date, d]));
  return (['L', 'M', 'H'] as const).map((i) => {
    const xs = daily.flatMap((d) => {
      const hrv = d.intensity === i ? byDate.get(addDays(d.date, 1))?.hrv : undefined;
      return hrv == null ? [] : [hrv];
    });
    const avg = mean(xs);
    return { intensity: i, n: xs.length, hrv: avg == null ? null : round(avg) };
  });
}
