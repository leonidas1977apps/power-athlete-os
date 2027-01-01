// The figures behind a progress report. The app does all the adding up, so every AI model starts from the same numbers.
import { entered } from './entered';
import type { Daily, Injury, Profile, Scan } from '../types';
import { addDays, diffDays, mondayOf } from './dates';
import { totals } from './food';
import { bmi, guard, targets } from './targets';

export type Period = 'day' | 'week' | 'month' | 'all';
export const PERIODS: { value: Period; label: string }[] = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'all', label: 'All time' }];
export const METRICS = ['food', 'protein', 'water', 'training', 'activity', 'sleep', 'recovery', 'weight', 'supplements', 'consistency'] as const;
export type Metric = (typeof METRICS)[number];

/** `back` counts whole periods before the current one. */
export function range(period: Period, today: string, first: string, back = 0): { from: string; to: string } {
  if (period === 'day') return { from: addDays(today, -back), to: addDays(today, -back) };
  if (period === 'week') {
    const from = addDays(mondayOf(today), -7 * back);
    return { from, to: addDays(from, 6) < today ? addDays(from, 6) : today };
  }
  if (period === 'month') {
    const [y, m] = today.split('-').map(Number);
    const start = new Date(Date.UTC(y, m - 1 - back, 1));
    const from = start.toISOString().slice(0, 10);
    const end = new Date(Date.UTC(y, m - back, 0)).toISOString().slice(0, 10);
    return { from, to: end < today ? end : today };
  }
  return { from: first < today ? first : today, to: today };
}

export interface DayRow { date: string; kcal?: number; protein?: number; water?: number; trainingMin?: number; trained?: string; sleepMin?: number; weightKg?: number; mood?: number; steps?: number; burnKcal?: number }

export interface ReportData { daily: Daily[]; scans: Scan[]; profile?: Profile | null; injuries?: Injury[]; waterGoal: number }

const mean = (list: number[], places = 0) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10 ** places) / 10 ** places : undefined);
const have = <T,>(x: T | undefined): x is T => x != null;

export function metrics({ daily, scans, profile, injuries, waterGoal }: ReportData, from: string, to: string) {
  const g = profile ? guard(profile) : null;
  const target = profile && !g!.hideNumbers ? targets(profile) : null;
  const logs = new Map(daily.map((d) => [d.date, d]));
  const weights = new Map(scans.filter((s) => s.device === 'Hume' && s.weightKg != null).map((s) => [s.date, s.weightKg!]));
  const days: DayRow[] = Array.from({ length: diffDays(to, from) + 1 }, (_, i) => {
    const date = addDays(from, i);
    const d = logs.get(date);
    const food = d?.foods?.length ? totals(d.foods) : undefined;
    const minutes = (d?.workout ?? []).reduce((n, w) => n + (w.minutes ?? 0), 0);
    return {
      date,
      kcal: food && !g?.hideNumbers ? food.kcal : undefined,
      protein: food && !g?.hideNumbers ? food.protein : undefined,
      water: d?.water,
      trainingMin: minutes || undefined,
      trained: d?.intensity && d.intensity !== 'none' ? d.intensity : d?.workout?.length ? 'tracked' : undefined,
      sleepMin: d?.sleepMin,
      steps: d?.steps,
      burnKcal: g?.hideNumbers ? undefined : d?.burnKcal,
      weightKg: g?.hideNumbers ? undefined : weights.get(date),
      mood: d?.mood,
    };
  });
  const sets = days.flatMap((r) => logs.get(r.date)?.workout ?? []);
  const logged = days.filter((r) => {
    const d = logs.get(r.date);
    return r.weightKg != null || entered(d);
  });
  const kcal = days.map((r) => r.kcal).filter(have);
  const protein = days.map((r) => r.protein).filter(have);
  const water = days.map((r) => r.water).filter(have);
  const sleep = days.map((r) => r.sleepMin).filter(have);
  const weighed = days.map((r) => r.weightKg).filter(have);
  const steps = days.map((r) => r.steps).filter(have);
  const burned = days.map((r) => r.burnKcal).filter(have);
  const stage = (pick: (d: Daily) => number | undefined) => mean(days.map((r) => { const d = logs.get(r.date); return d && pick(d); }).filter(have));
  return {
    from, to, days, dayCount: days.length, loggedDays: logged.length,
    bestStreak: days.reduce((a, r) => { const run = logged.includes(r) ? a.run + 1 : 0; return { run, best: Math.max(a.best, run) }; }, { run: 0, best: 0 }).best,
    food: kcal.length ? { loggedDays: kcal.length, averageKcal: mean(kcal)!, targetKcal: target?.kcal, daysNearTarget: target ? kcal.filter((k) => Math.abs(k - target.kcal) <= 100).length : undefined } : undefined,
    protein: protein.length ? { averageG: mean(protein)!, targetG: target?.protein } : undefined,
    water: water.length ? { loggedDays: water.length, averageMl: mean(water)!, goalMl: waterGoal, goalDays: water.filter((w) => w >= waterGoal).length } : undefined,
    training: days.some((r) => r.trained) ? {
      trainingDays: days.filter((r) => r.trained).length,
      hardDays: days.filter((r) => r.trained === 'H').length,
      sets: sets.reduce((n, w) => n + (w.sets?.length ?? 0), 0),
      volumeKg: Math.round(sets.reduce((n, w) => n + (w.sets ?? []).reduce((v, s) => v + (s.reps ?? 0) * (s.kg ?? 0), 0), 0)),
      minutes: days.reduce((n, r) => n + (r.trainingMin ?? 0), 0),
      distanceKm: Math.round(sets.reduce((n, w) => n + (w.distanceKm ?? 0), 0) * 10) / 10,
    } : undefined,
    sleep: sleep.length ? { nights: sleep.length, averageMin: mean(sleep)!, averageDeepMin: stage((d) => d.deepSleepMin), averageRemMin: stage((d) => d.remSleepMin) } : undefined,
    // Counted by a watch, so only there when one has been synced.
    activity: steps.length || burned.length ? { stepDays: steps.length, averageSteps: mean(steps), averageBurnKcal: mean(burned) } : undefined,
    recovery: { averageHrvMs: mean(days.map((r) => logs.get(r.date)?.hrv).filter(have)), activeInjuries: (injuries ?? []).filter((i) => i.start <= to && (!i.end || i.end >= from)).length },
    weight: weighed.length > 1 ? { firstKg: weighed[0], lastKg: weighed.at(-1)!, changeKg: Math.round((weighed.at(-1)! - weighed[0]) * 10) / 10 } : undefined,
    supplements: days.some((r) => logs.get(r.date)?.taken?.length) ? { daysTicked: days.filter((r) => logs.get(r.date)?.taken?.length).length } : undefined,
    goal: profile?.goal,
    // Limits the advice has to respect.
    limits: { noCalorieCut: !!g?.noDeficit, noFasting: !!g?.noFasting, hideNumbers: !!g?.hideNumbers, under18: !!profile && profile.age < 18, healthyWeight: !profile || !profile.weightKg || bmi(profile.weightKg, profile.heightCm) >= 18.5 },
  };
}
export type Metrics = ReturnType<typeof metrics>;

/** Plain observations worked out on the phone, shown whether or not an AI service is set up. */
export function localNotes(m: Metrics): string[] {
  return [
    `You logged something on ${m.loggedDays} of ${m.dayCount} day${m.dayCount === 1 ? '' : 's'}.`,
    !m.limits.hideNumbers && m.bestStreak > 1 && `Longest streak: ${m.bestStreak} days in a row.`,
    m.water && `Water goal met on ${m.water.goalDays} of ${m.water.loggedDays} logged day${m.water.loggedDays === 1 ? '' : 's'}.`,
    m.food?.daysNearTarget != null && `Calories within 100 of target on ${m.food.daysNearTarget} of ${m.food.loggedDays} day${m.food.loggedDays === 1 ? '' : 's'}.`,
    m.training && `Trained on ${m.training.trainingDays} day${m.training.trainingDays === 1 ? '' : 's'}.`,
    m.sleep && `Average sleep ${Math.floor(m.sleep.averageMin / 60)} h ${m.sleep.averageMin % 60} min.`,
  ].filter((x): x is string => !!x);
}

/** Next steps from fixed rules, for when no AI service is set up. They respect the same limits the AI is given. */
export function localNextSteps(m: Metrics): string[] {
  if (m.dayCount < 3 || !m.loggedDays) return [];
  const { under18, hideNumbers, noCalorieCut } = m.limits;
  const share = (part: number, whole: number) => part / Math.max(1, whole);
  const perWeek = m.training ? (m.training.trainingDays * 7) / m.dayCount : 0;
  const food = !under18 && !hideNumbers ? m.food : undefined;
  const steps = [
    m.recovery.activeInjuries > 0 && 'Stick to pain-free movements, and see a qualified professional if it is not settling.',
    share(m.loggedDays, m.dayCount) < 0.7 && 'Log one thing every day, even just water. Gaps hide what is working.',
    m.sleep && m.sleep.averageMin < 420 && 'Go to bed 30 minutes earlier on three nights this week.',
    m.water && share(m.water.goalDays, m.water.loggedDays) < 0.5 && 'Add a glass of water mid-morning and another mid-afternoon.',
    food?.targetKcal != null && food.averageKcal > food.targetKcal + 150 && !noCalorieCut && 'Plan the next day’s main meals the evening before, to stay closer to your calorie target.',
    food?.targetKcal != null && food.averageKcal < food.targetKcal - 150 && 'You are averaging under your target. Add a protein-rich snack.',
    !under18 && !hideNumbers && m.protein?.targetG != null && m.protein.averageG < m.protein.targetG * 0.85 && 'Put a protein food in breakfast: it is the easiest meal to improve.',
    !under18 && perWeek < 2 && 'Book two short sessions into your week now, and treat them as appointments.',
    perWeek >= 6 && 'Keep at least one full rest day.',
  ].filter((x): x is string => !!x).slice(0, 3);
  return steps.length ? steps : ['You are on track. Keep the same routine next week, and change one thing at a time.'];
}
