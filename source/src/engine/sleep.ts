// Sleep stages: what each is called, the order they are drawn in, and how long was spent in each.
import type { SleepTrack, Stage } from '../types';

export const STAGES: { id: Stage; label: string }[] = [{ id: 'awake', label: 'Awake' }, { id: 'rem', label: 'REM' }, { id: 'light', label: 'Light' }, { id: 'deep', label: 'Deep' }];

export function stageTotals(track: SleepTrack): Record<Stage, number> {
  const t = { awake: 0, rem: 0, light: 0, deep: 0 };
  for (const [stage, , length] of track.spans) t[stage] += length;
  return t;
}

/** The clock time so many minutes after "23:40". */
export function clockAfter(start: string, minutes: number) {
  const [h, m] = start.split(':').map(Number);
  const at = (h * 60 + m + Math.round(minutes)) % 1440;
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
}

export const fmtMin = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`);
