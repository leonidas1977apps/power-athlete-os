import type { Daily, Protocol, Scan } from '../types';
import { addDays } from './dates';
import { fmtSleep } from './dates';

/** Plain-language outliers for a "Confirm or Fix" prompt. Empty means save straight away. */
export function outliers(daily: Partial<Daily>, scan: Scan | null, scans: Scan[], protocol: Protocol): string[] {
  const v = protocol.validation;
  const out: string[] = [];
  const range = (x: number | undefined, lo: number, hi: number, text: (x: number) => string) => {
    if (x != null && (x < lo || x > hi)) out.push(text(x));
  };
  range(daily.calories, 0, v.caloriesMax, (x) => `Total calories ${x} kcal is above ${v.caloriesMax}.`);
  range(daily.sleepMin, v.sleepMinMinutes, v.sleepMaxMinutes, (x) => `Sleep ${fmtSleep(x)} is outside ${fmtSleep(v.sleepMinMinutes)} to ${fmtSleep(v.sleepMaxMinutes)}.`);
  range(daily.hrv, v.hrvMin, v.hrvMax, (x) => `HRV ${x} ms is outside ${v.hrvMin} to ${v.hrvMax} ms.`);
  range(daily.rhr, 30, 120, (x) => `Resting HR ${x} bpm looks unusual.`);
  range(daily.maxHr, 60, 220, (x) => `Max HR ${x} bpm looks unusual.`);
  range(daily.sleepScore, 0, 100, (x) => `Sleep score ${x} is outside 0 to 100.`);
  range(daily.charge, 0, 100, (x) => `Readiness score ${x} is outside 0 to 100.`);
  const stages = (daily.remSleepMin ?? 0) + (daily.deepSleepMin ?? 0) + (daily.restfulSleepMin ?? 0);
  if (daily.sleepMin != null && stages > daily.sleepMin) out.push(`Sleep stages add up to ${fmtSleep(stages)}, more than the ${fmtSleep(daily.sleepMin)} total.`);
  range(daily.proteinG, 0, 350, (x) => `Protein ${x}g looks unusual.`);
  if (scan) {
    range(scan.weightKg, 60, 160, (x) => `Weight ${x} kg looks unusual.`);
    range(scan.bodyFatPct, 5, 50, (x) => `Body fat ${x}% looks unusual.`);
    range(scan.leanMassKg, 25, 120, (x) => `Lean mass ${x} kg looks unusual.`);
    range(scan.bodyWaterPct, 35, 75, (x) => `Body water ${x}% looks unusual.`);
    range(scan.visceralFat, 1, 30, (x) => `Visceral fat ${x} looks unusual.`);
    if (scan.weightKg != null) {
      for (const [label, x] of [['Fat mass', scan.fatMassKg], ['Skeletal muscle', scan.muscleKg]] as const) {
        if (x != null && x >= scan.weightKg) out.push(`${label} ${x} kg is not less than your weight.`);
      }
      // Compare with yesterday's and tomorrow's scans, same device only so calibration gaps don't fire it.
      const near = scans.filter((s) => s.device === scan.device && s.weightKg != null && (s.date === addDays(scan.date, -1) || s.date === addDays(scan.date, 1)));
      const worst = near.map((s) => Math.abs(scan.weightKg! - s.weightKg!)).sort((a, b) => b - a)[0];
      if (worst > v.weightSwingKg) out.push(`Weight has moved ${worst.toFixed(1)} kg within 24 hours.`);
    }
  }
  return out;
}
