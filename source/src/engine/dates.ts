// All calendar maths uses local 'YYYY-MM-DD' strings, computed via UTC so DST never shifts a day.
const toUtc = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * 86_400_000);
export const diffDays = (a: string, b: string) => Math.round((toUtc(a) - toUtc(b)) / 86_400_000);
export const weekdayIndex = (d: string) => (new Date(toUtc(d)).getUTCDay() + 6) % 7; // Monday = 0
export const mondayOf = (d: string) => addDays(d, -weekdayIndex(d));
export const nextMonday = (d: string) => addDays(mondayOf(d), 7);

export const localDate = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(toUtc(d)).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

/** A local Date for HH:MM on the same calendar day as `now`. */
export const atTime = (now: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
};

export const fmtDuration = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
};

export const fmtSleep = (min?: number) => (min == null ? '–' : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`);
