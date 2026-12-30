// Turns Google Health exercise records into workouts.
import { make, type Imported } from './watch';

interface Civil { date?: { year?: number; month?: number; day?: number }; time?: { hours?: number; minutes?: number; seconds?: number } }
export interface HealthPoint {
  exercise?: {
    displayName?: string;
    exerciseType?: string;
    activeDuration?: string;
    interval?: { startTime?: string; endTime?: string; civilStartTime?: Civil };
    metricsSummary?: { caloriesKcal?: number; distanceMillimeters?: number };
  };
}

const two = (n = 0) => String(n).padStart(2, '0');

/** The time on the wearer's own clock, as "2026-12-30 07:15:00". */
function startOf(interval: NonNullable<HealthPoint['exercise']>['interval']): string | undefined {
  const c = interval?.civilStartTime;
  if (c?.date?.year) return `${c.date.year}-${two(c.date.month)}-${two(c.date.day)} ${two(c.time?.hours)}:${two(c.time?.minutes)}:${two(c.time?.seconds)}`;
  if (!interval?.startTime) return;
  const d = new Date(interval.startTime);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

const typeName = (type = '') => {
  const words = type === 'EXERCISE_TYPE_UNSPECIFIED' ? '' : type.toLowerCase().replace(/_/g, ' ');
  return words ? words[0].toUpperCase() + words.slice(1) : 'Workout';
};

export function googleWorkouts(points: HealthPoint[]): Imported[] {
  return points.flatMap(({ exercise: e }) => {
    const start = e && startOf(e.interval);
    if (!e || !start) return [];
    // Active time leaves out pauses; the whole span is the fallback.
    const seconds = parseFloat(e.activeDuration ?? '') || (e.interval?.startTime && e.interval.endTime ? (Date.parse(e.interval.endTime) - Date.parse(e.interval.startTime)) / 1000 : 0);
    return [make(e.displayName || typeName(e.exerciseType), start, seconds / 60, (e.metricsSummary?.distanceMillimeters ?? 0) / 1_000_000, e.metricsSummary?.caloriesKcal ?? 0)];
  });
}
