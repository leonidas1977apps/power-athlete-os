// Two made-up people and a month of their records, so every screen can be seen filled in. Nothing here is real.
import type { AppState, Athlete, DayMode, FoodDb, Genetics, LabPanel, Profile, Supplements } from '../types';
import { addDays, mondayOf } from './dates';
import { sampleMonth, type Pattern } from './sample';
import { recommendedWater } from './water';

const PEOPLE: Record<Pattern, Profile> = {
  onTrack: { name: 'Sam (demo)', sex: 'female', age: 34, heightCm: 168, weightKg: 74, goal: 'lose', targetKg: 66, pace: 0.5, dayJob: 'seated', sessions: 4, minutes: 45, experience: 'regular', eating: 'open', allergens: ['peanut'], health: [], bedtime: '22:30' },
  offPlan: { name: 'Jordan (demo)', sex: 'male', age: 47, heightCm: 180, weightKg: 94, goal: 'lose', targetKg: 84, pace: 0.5, dayJob: 'seated', sessions: 3, minutes: 30, experience: 'new', eating: '16:8', allergens: ['lactose'], health: [], bedtime: '23:30' },
};

// A made-up list so the tick boxes have something in them. The doses say nothing on purpose.
const EVERY_DAY: DayMode[] = ['fed', 'omad', 'refeed', 'deload'];
const SUPPLEMENTS: Supplements = {
  blocks: [
    { id: 'demo-am', time: '08:00', title: 'Morning (demo)', note: '', items: [{ id: 'demo-d', name: 'Vitamin D', dose: '1 serving', modes: EVERY_DAY }, { id: 'demo-omega', name: 'Omega 3', dose: '1 serving', modes: EVERY_DAY }, { id: 'demo-creatine', name: 'Creatine', dose: '1 serving', modes: EVERY_DAY }] },
    { id: 'demo-pm', time: '21:00', title: 'Evening (demo)', note: '', items: [{ id: 'demo-mg', name: 'Magnesium', dose: '1 serving', modes: EVERY_DAY }] },
  ],
};

export interface DemoInput { pattern: Pattern; today: string; waterGoal: number; random?: () => number }

export function demoData({ pattern, today, waterGoal, random = Math.random }: DemoInput) {
  const supplementIds = SUPPLEMENTS.blocks.flatMap((b) => b.items.map((i) => i.id));
  const profile = PEOPLE[pattern];
  const goal = waterGoal || recommendedWater(profile);
  const good = pattern === 'onTrack';
  const make = { pattern, profile, waterGoal: goal, supplementIds, random };
  const month = sampleMonth({ ...make, today });
  // Today, part way through: breakfast, this morning's readings and some water.
  const next = sampleMonth({ ...make, today: addDays(today, 1) });
  const last = next.daily[next.daily.length - 1];
  const todays = {
    ...last, date: today, water: Math.round((goal * (good ? 0.6 : 0.25)) / 250) * 250,
    foods: last.foods?.slice(0, 1).map((f) => ({ ...f, id: `demo-${today}` })),
    workout: undefined, intensity: undefined, maxHr: undefined, saunaMin: undefined, pulsio: undefined, highSweat: undefined, rested: undefined, adherence: undefined, calories: undefined, proteinG: undefined,
    taken: supplementIds.slice(0, good ? 3 : 1), mood: good ? 4 : 2, journal: good ? 'Ready for today.' : 'Slow start this morning.',
  };
  const daily = [...month.daily.filter((d) => d.date < today), todays];
  const start = addDays(today, -30);

  const state: Partial<AppState> = {
    profile, extras: true, programmeStart: mondayOf(start), lastBackup: today,
    sore: good ? [] : ['knee'], rehabLower: !good, rehabUpper: false,
    injuries: good
      ? [{ id: 'demo-i1', area: 'shoulder', severity: 'niggle', start: addDays(today, -26), end: addDays(today, -15), notes: 'Eased off pressing for a week.' }]
      : [{ id: 'demo-i1', area: 'knee', severity: 'niggle', start: addDays(today, -12), notes: 'Sore on stairs.' }, { id: 'demo-i2', area: 'lowerBack', severity: 'strain', start: addDays(today, -28), end: addDays(today, -18) }],
    events: [{ id: 'demo-e1', date: addDays(today, -9), name: 'Birthday dinner', size: 'medium' }, { id: 'demo-e2', date: addDays(today, 6), name: 'Wedding', size: 'big' }],
    lastFast: { startedAt: `${addDays(today, -3)}T19:00:00.000Z`, endedAt: `${addDays(today, -2)}T11:00:00.000Z` },
  };

  const athlete: Partial<Athlete> = {
    name: profile.name, baselineWeightKg: profile.weightKg, phaseTargetKg: profile.weightKg - 4,
    target: { weightKg: profile.targetKg!, bodyFatPct: good ? 25 : 18, bodyFatSource: 'Hume', visceralFat: 8, visceralSource: 'BioAge', leanMassFloorKg: good ? 50 : 70 },
    gravityWell: { lowKg: profile.weightKg - 3, highKg: profile.weightKg - 1 },
    hydration: { alertBelowPct: 50, optimalLowPct: 52, optimalHighPct: 60 },
    insights: [{ title: 'Demo note', text: 'Weigh first thing, before drinking, so readings compare fairly.' }],
    legacy: [{ period: 'Last year (demo)', weight: `${profile.weightKg + 3} kg`, bodyFat: '31%', visceral: '11', note: 'Made-up history.' }],
    failureAudit: ['Weekends slipped when nothing was planned.', 'Short nights led to skipped sessions.'],
  };

  const genetics: Genetics = {
    source: 'Demo report (fictitious)', sample: 'DEMO-000',
    traits: [
      { id: 'demo-caffeine', category: 'Sleep', title: 'Caffeine clearance', result: 'Slow', genes: ['Demo marker A'], rule: 'Avoid caffeine after 13:00.' },
      { id: 'demo-lactose', category: 'Diet', title: 'Lactose tolerance', result: good ? 'Tolerant' : 'Reduced', genes: ['Demo marker B'], rule: 'Watch how dairy sits with you.' },
      { id: 'demo-salt', category: 'Diet', title: 'Salt sensitivity', result: good ? 'Typical' : 'Raised', genes: ['Demo marker C'], rule: 'Keep an eye on salty foods.' },
      { id: 'demo-power', category: 'Training', title: 'Power and aerobic mix', result: 'Balanced', genes: ['Demo marker D'], rule: 'Mix strength work with steady aerobic work.' },
    ],
  };

  const foods: Partial<FoodDb> = {
    test: 'Demo food sensitivity report', date: addDays(today, -40), ref: 'DEMO', disclaimer: 'Fictitious results.',
    foods: ([['Cow milk', good ? 12 : 34, 'Dairy'], ['Egg white', 26, 'Eggs'], ['Wheat', 18, 'Grains'], ['Almond', 8, 'Nuts'], ['Peanut', good ? 36 : 4, 'Nuts'], ['Salmon', 0, 'Fish'], ['Chicken', 0, 'Meat'], ['Rice', 0, 'Grains'], ['Oats', 17, 'Grains'], ['Tomato', 25, 'Vegetables']] as const).map(([name, uml, group]) => ({ name, uml, group })),
  };

  const panel = (id: string, ago: number, shift: number): LabPanel => ({
    id, lab: 'Demo Lab', date: addDays(today, -ago),
    markers: [
      { name: 'Testosterone', value: good ? 17 + shift : 11 + shift, unit: 'nmol/L', min: good ? 0.3 : 8.6, max: good ? 29 : 29 },
      { name: 'Vitamin D', value: good ? 68 + shift * 4 : 38 + shift, unit: 'nmol/L', min: 50, max: 175 },
      { name: 'Ferritin', value: good ? 60 + shift : 210 + shift, unit: 'ug/L', min: 30, max: 200 },
      { name: 'HbA1c', value: good ? 33 : 41, unit: 'mmol/mol', min: 20, max: 39 },
    ],
  });
  const labs = [panel('demo-lab-1', 75, 0), panel('demo-lab-2', 5, 2)];

  return { daily, scans: month.scans, state, athlete, genetics, foods, labs, supplements: SUPPLEMENTS };
}
