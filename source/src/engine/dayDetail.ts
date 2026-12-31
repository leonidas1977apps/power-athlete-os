// What was recorded behind each of a day's goals, so a medal can be understood afterwards.
import type { GoalKey, StreakData } from './streaks';
import { fmtSleep } from './dates';
import { totals } from './food';
import { performed } from './workout';

const MOODS = ['Really low', 'Low', 'Okay', 'Good', 'Great'];
const LOAD = { L: 'Low', M: 'Medium', H: 'High' };
const n = (x: number) => Math.round(x).toLocaleString('en-GB');

/** A short line for each goal; empty where nothing was recorded. `hideFigures` keeps calories and weight out of sight. */
export function dayDetail(date: string, { daily, scans, waterGoal }: Pick<StreakData, 'daily' | 'scans' | 'waterGoal'>, hideFigures = false): Partial<Record<GoalKey, string>> {
  const d = daily.find((x) => x.date === date);
  const weight = hideFigures ? undefined : scans.find((s) => s.date === date && s.weightKg != null)?.weightKg;
  const foods = d?.foods?.length ?? 0;
  const moved = (d?.workout ?? []).filter(performed);
  const training = [
    moved.map((e) => (e.minutes ? `${e.name}, ${n(e.minutes)} min` : e.name)).join('; '),
    d?.intensity && d.intensity !== 'none' ? `${LOAD[d.intensity]} intensity` : '',
  ].filter(Boolean).join(' · ');
  return {
    mood: d?.mood ? MOODS[d.mood - 1] : '',
    body: [weight != null && `${weight} kg`, d?.sleepMin != null && `${fmtSleep(d.sleepMin)} sleep`, d?.hrv != null && `HRV ${d.hrv} ms`].filter(Boolean).join(' · '),
    food: [foods > 0 && `${foods} item${foods === 1 ? '' : 's'}`, !hideFigures && (foods ? `${n(totals(d!.foods!).kcal)} kcal` : d?.calories != null && `${n(d.calories)} kcal`)].filter(Boolean).join(' · '),
    water: `${n(d?.water ?? 0)} of ${n(waterGoal)} ml`,
    training,
    rest: d?.intensity === 'H' ? 'A hard session is not rest' : training || (d?.rested || d?.intensity === 'none' ? 'Rested' : ''),
  };
}
