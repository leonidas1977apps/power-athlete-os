// What a run of readings has to say: the average, the high and low days, and which way it has moved.
import { mean, type Point } from './trends';

export function story(points: Point[]) {
  if (!points.length) return null;
  const values = points.map((p) => p.value);
  const high = values.indexOf(Math.max(...values));
  const low = values.indexOf(Math.min(...values));
  // Each end is averaged over up to a week of readings, so one odd day does not set the change.
  const n = Math.min(7, Math.floor(points.length / 2));
  return {
    average: mean(values)!,
    change: n ? mean(values.slice(-n))! - mean(values.slice(0, n))! : undefined,
    high,
    low,
    flat: values[high] === values[low],
  };
}
