import type { Daily, Scan } from '../types';

const DAILY_COLS = ['hrv', 'sleepMin', 'sleepScore', 'rhr', 'lumen', 'symptoms', 'intensity', 'sessionType', 'maxHr', 'saunaMin', 'pulsio', 'adherence', 'calories', 'proteinG', 'highSweat', 'taken', 'notes'] as const;
const SCAN_COLS = ['weightKg', 'bodyFatPct', 'leanMassKg', 'bodyWaterPct', 'visceralFat'] as const;

export function csvCell(v: unknown): string {
  if (v == null) return '';
  let s = Array.isArray(v) ? v.join('; ') : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheets running it as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(daily: Daily[], scans: Scan[]): string {
  const dates = [...new Set([...daily.map((d) => d.date), ...scans.map((s) => s.date)])].sort();
  const header = ['date', ...DAILY_COLS, ...['Hume', 'BioAge'].flatMap((d) => SCAN_COLS.map((c) => `${d}_${c}`))];
  const rows = dates.map((date) => {
    const d = daily.find((x) => x.date === date);
    const scanCells = (['Hume', 'BioAge'] as const).flatMap((dev) => {
      const s = scans.find((x) => x.date === date && x.device === dev);
      return SCAN_COLS.map((c) => s?.[c]);
    });
    return [date, ...DAILY_COLS.map((c) => d?.[c]), ...scanCells].map(csvCell).join(',');
  });
  return [header.join(','), ...rows].join('\r\n');
}
