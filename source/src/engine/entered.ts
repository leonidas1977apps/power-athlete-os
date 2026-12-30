// Whether a day holds anything the person put in themselves. Figures that arrive by sync on their own do not count,
// or a single sync would fill weeks of a streak.
import type { Daily } from '../types';

const AUTOMATIC = ['date', 'sample', 'steps', 'burnKcal', 'activeKcal', 'sleepTrack', 'sleepFrom', 'hrvFrom'];

export const entered = (log: Daily | undefined) => Object.entries(log ?? {}).some(([k, v]) =>
  !AUTOMATIC.includes(k) && !(k === 'hrv' && log!.hrvFrom === 'google') && v != null && v !== '' && (!Array.isArray(v) || v.length > 0));
