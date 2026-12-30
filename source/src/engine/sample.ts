// Invented months of records, for testing reports. Every record is marked `sample` so it can be taken out again.
import type { Daily, FoodEntry, Profile, Scan, SleepTrack, WorkoutExercise } from '../types';
import { addDays } from './dates';
import { guard, targets } from './targets';

export type Pattern = 'onTrack' | 'offPlan';
export const PATTERNS: { value: Pattern; label: string }[] = [{ value: 'onTrack', label: 'On track' }, { value: 'offPlan', label: 'Off plan' }];

/** The habits behind each pattern. Shares are the chance of something happening on a given day. */
const HABITS = {
  onTrack: { logs: 0.93, meals: 1, kcal: 0.99, spread: 0.06, protein: 1, water: 1.04, trains: 1, sleep: 445, mood: 4, supplements: 0.9, weekendSlip: 0.14 },
  offPlan: { logs: 0.6, meals: 0.75, kcal: 1.2, spread: 0.2, protein: 0.65, water: 0.6, trains: 0.35, sleep: 375, mood: 2.6, supplements: 0.3, weekendSlip: 0.2 },
};

const MEALS: [name: string, share: number, protein: number][] = [['Porridge with yoghurt and berries', 0.24, 0.2], ['Chicken and rice bowl', 0.31, 0.34], ['Salmon, potatoes and greens', 0.33, 0.34], ['Snack', 0.12, 0.12]];
const TREATS = ['Takeaway pizza', 'Pastry and a large coffee', 'Fish and chips', 'Crisps and chocolate'];
const LIFTS = [['Goblet squat', 24], ['Dumbbell bench press', 18], ['Seated row', 45], ['Romanian deadlift', 40], ['Shoulder press', 12]] as const;

const JOURNAL = {
  onTrack: ['Felt strong today.', 'Slept well and got the session in early.', 'Good day. Prepped lunches for tomorrow.', 'Energy up this week.'],
  offPlan: ['Long day, skipped the gym.', 'Tired and snacked late.', 'Knee was grumbling so kept it light.', 'Want to get back to it next week.'],
};
const one = (n: number) => Math.round(n * 10) / 10;

/** A believable night: deep sleep early, longer REM towards morning, a few short wakings. */
function night(asleep: number, rem: number, deep: number): SleepTrack {
  const light = Math.max(8, asleep - rem - deep);
  const spans: SleepTrack['spans'] = [];
  let at = 0;
  const add = (stage: SleepTrack['spans'][number][0], length: number) => { if (length > 0) { spans.push([stage, at, length]); at += length; } };
  const share = (total: number, parts: number[]) => parts.map((p, i) => (i === parts.length - 1 ? total - parts.slice(0, -1).reduce((n, q) => n + Math.round(total * q), 0) : Math.round(total * p)));
  const lights = share(light, [0.1, 0.15, 0.1, 0.15, 0.15, 0.15, 0.1, 0.1]);
  const deeps = share(deep, [0.6, 0.4]);
  share(rem, [0.15, 0.2, 0.3, 0.35]).forEach((r, i) => {
    add('light', lights[i * 2]);
    if (i < 2) add('deep', deeps[i]);
    add('light', lights[i * 2 + 1]);
    add('rem', r);
    if (i > 0) add('awake', 3);
  });
  return { start: '23:10', minutes: at, spans };
}

export interface SampleInput { pattern: Pattern; today: string; profile?: Profile | null; waterGoal: number; supplementIds?: string[]; random?: () => number }

/** Thirty days ending yesterday, so nothing is invented for today. */
export function sampleMonth({ pattern, today, profile, waterGoal, supplementIds = [], random = Math.random }: SampleInput): { daily: Daily[]; scans: Scan[] } {
  const h = HABITS[pattern];
  const t = profile && !guard(profile).hideNumbers ? targets(profile) : null;
  const kcalTarget = t?.kcal ?? 2200;
  const proteinTarget = t?.protein ?? 130;
  const goal = profile?.goal;
  const perWeek = Math.max(1, Math.round((profile?.sessions || 3) * h.trains));
  const around = (value: number, spread: number) => value * (1 + (random() * 2 - 1) * spread);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  // Weekly change in kg. Off plan goes nowhere, or the wrong way.
  const drift = goal === 'lose' ? (pattern === 'onTrack' ? -0.5 : 0.25) : goal === 'muscle' ? (pattern === 'onTrack' ? 0.25 : -0.1) : pattern === 'onTrack' ? 0 : 0.2;
  const startKg = profile?.weightKg ?? 80;
  const daily: Daily[] = [];
  const scans: Scan[] = [];
  let sessions = 0;

  for (let i = 0; i < 30; i++) {
    const date = addDays(today, i - 30);
    const weekend = [0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
    const slip = random() < (weekend ? h.weekendSlip * 2 : h.weekendSlip / 2);
    // People who drift tend to log less as the month goes on.
    if (random() > h.logs - (pattern === 'offPlan' ? i / 150 : 0)) continue;

    const dayKcal = around(kcalTarget * h.kcal, h.spread) + (slip ? 500 : 0);
    const meals = MEALS.filter(() => random() < h.meals + 0.05);
    const eaten = meals.length ? meals : [MEALS[1]];
    const shareTotal = eaten.reduce((n, m) => n + m[1], 0);
    const foods: FoodEntry[] = eaten.map(([name, share, protein], n) => {
      const kcal = Math.round((dayKcal * share) / shareTotal);
      const p = Math.round(around(proteinTarget * h.protein * protein, 0.12));
      const fat = Math.round((kcal * 0.3) / 9);
      return { id: `sample-${date}-${n}`, name: slip && n === eaten.length - 1 ? pick(TREATS) : name, source: 'manual', kcal, protein: p, fat, carbs: Math.max(0, Math.round((kcal - p * 4 - fat * 9) / 4)), sugar: Math.round(kcal * (slip ? 0.045 : 0.025)), fibre: Math.round(kcal / (pattern === 'onTrack' ? 75 : 140)), satFat: Math.round(fat * 0.35), salt: Math.round(around(5, 0.3) * share * 10) / 10 };
    });

    const trained = random() < (perWeek / 7) * (slip ? 0.3 : 1);
    const cardio = trained && random() < 0.3;
    const workout: WorkoutExercise[] = !trained ? [] : cardio
      ? [{ id: `sample-${date}-c`, name: pick(['Exercise bike', 'Rowing machine', 'Brisk walk']), kind: 'cardio', minutes: Math.round(around(32, 0.3)), distanceKm: Math.round(around(5, 0.35) * 10) / 10 }]
      : [...LIFTS].sort(() => random() - 0.5).slice(0, pattern === 'onTrack' ? 4 : 2).map(([name, kg], n) => ({ id: `sample-${date}-${n}`, name, kind: 'strength' as const, rest: 90, minutes: 10, sets: Array.from({ length: 3 }, () => ({ reps: Math.round(around(9, 0.2)), kg: Math.round((kg * (1 + (pattern === 'onTrack' ? i / 300 : 0))) / 2.5) * 2.5, done: true })) }));

    const sleepMin = Math.round(around(h.sleep, 0.08) - (slip ? 55 : 0));
    // Varied by the day's number, not by chance, so adding these leaves every other invented figure as it was.
    const steps = Math.round((pattern === 'onTrack' ? 9200 : 4600) * (0.7 + ((i * 37) % 13) / 20));
    const activeKcal = Math.round(steps * 0.04 + (trained ? 320 : 0));
    daily.push({
      date, sample: true, foods, sleepMin,
      steps, activeKcal, burnKcal: activeKcal + 1680 + ((i * 11) % 40),
      water: Math.round(around(waterGoal * h.water, 0.18) / 250) * 250,
      sleepScore: Math.max(30, Math.min(95, Math.round(sleepMin / 5.6))),
      hrv: Math.round(around(pattern === 'onTrack' ? 52 : 41, 0.12)),
      rhr: Math.round(around(pattern === 'onTrack' ? 57 : 65, 0.05)),
      mood: Math.max(1, Math.min(5, Math.round(around(h.mood, 0.25)) - (slip ? 1 : 0))),
      adherence: slip ? 'No' : pattern === 'onTrack' ? 'Yes' : pick(['Kinda', 'No'] as const),
      ...(supplementIds.length && random() < h.supplements && { taken: supplementIds }),
      ...(!trained && random() < h.supplements && { rested: true }),
      ...(trained && { workout, intensity: cardio ? 'L' : pick(['M', 'H'] as const), maxHr: Math.round(around(cardio ? 138 : 158, 0.06)) }),
      // The first session and every third one after it ends in the sauna.
      ...(trained && sessions++ % 3 === 0 && { saunaMin: 15, pulsio: true, highSweat: true }),
      remSleepMin: Math.round(sleepMin * around(pattern === 'onTrack' ? 0.22 : 0.17, 0.1)),
      deepSleepMin: Math.round(sleepMin * around(pattern === 'onTrack' ? 0.18 : 0.12, 0.12)),
      restfulSleepMin: Math.round(sleepMin * around(pattern === 'onTrack' ? 0.86 : 0.74, 0.05)),
      charge: Math.max(5, Math.min(100, Math.round(around(pattern === 'onTrack' ? 76 : 46, 0.15) - (slip ? 14 : 0)))),
      lumen: Math.max(1, Math.min(5, Math.round(around(pattern === 'onTrack' ? 2.2 : 3.8, 0.3)))),
      calories: Math.round(dayKcal),
      proteinG: foods.reduce((n, f) => n + (f.protein ?? 0), 0),
      ...(random() < (pattern === 'onTrack' ? 0.3 : 0.45) && { journal: pick(JOURNAL[pattern]) }),
      ...(random() < (pattern === 'onTrack' ? 0.08 : 0.35) && { symptoms: [pick(pattern === 'onTrack' ? ['fatigue'] : ['fatigue', 'niggle', 'cramp', 'jaw'])] }),
      ...(slip && { notes: pick(['Busy day, ate out.', 'Late night.', 'Missed the session.']) }),
    });
    const day = daily[daily.length - 1];
    day.sleepTrack = night(sleepMin, day.remSleepMin!, day.deepSleepMin!);
    const weighDay = i % 2 === 0 || i === 29;
    const tested = i % 9 === 1;
    if (weighDay || tested) {
      const weightKg = one(startKg - (drift * (29 - i)) / 7 + (random() - 0.5) * 0.5);
      // Body make-up follows the weight: a good month loses a little fat and holds muscle.
      const done = i / 29;
      const bodyFatPct = one((profile?.sex === 'female' ? 30 : 23) - (pattern === 'onTrack' ? 2 * done : -0.9 * done) + (random() - 0.5) * 0.6);
      const fatMassKg = one((weightKg * bodyFatPct) / 100);
      const leanMassKg = one(weightKg - fatMassKg);
      const bodyWaterPct = one(around(pattern === 'onTrack' ? 55 : 50, 0.03));
      const water = (weightKg * bodyWaterPct) / 100;
      const body = { bodyFatPct, fatMassKg, leanMassKg, muscleKg: one(leanMassKg * 0.56), bodyWaterPct, ecwL: one(water * 0.4), icwL: one(water * 0.6), visceralFat: one((pattern === 'onTrack' ? 9 - done : 11 + done) + (random() - 0.5) * 0.4) };
      const scan = { date, sample: true, weightKg, ...body, postVoid: true, preFluid: true };
      if (weighDay) scans.push({ ...scan, device: 'Hume' });
      // A clinic-style scan now and then, reading a touch differently.
      if (tested) scans.push({ ...scan, device: 'BioAge', weightKg: one(weightKg + 0.4), bodyFatPct: one(bodyFatPct + 1.2), leanMassKg: one(leanMassKg - 0.5) });
    }
  }
  return { daily, scans };
}
