// What a badge stands for, why it is held, and what comes next, in plain words.
import { nextTier, type Category, type Tier } from './badges';
import { fmtDate } from './dates';

export interface Goals { waterGoal: number; stepGoal: number; sleepGoal: number }

const WHAT: Record<Category['key'], (g: Goals) => string> = {
  streak: () => 'For days in a row with something written down: a weigh-in, food, water, training or how you feel.',
  workouts: () => 'For turning up to train. Several activities on one day count as one session.',
  month: () => 'For the days you train in one calendar month, counted as one session each.',
  water: (g) => `For days you reached your water goal of ${g.waterGoal.toLocaleString('en-GB')} ml.`,
  food: () => 'For days with your food written down. It rewards keeping the diary, not eating less.',
  steps: (g) => `For days you reached your step goal of ${g.stepGoal.toLocaleString('en-GB')}.`,
  sleep: (g) => `For nights you slept ${g.sleepGoal / 60} hours or more, which is your sleep target.`,
  weighIns: () => 'For keeping track, one weigh-in at a time.',
  weight: () => 'A milestone on the road from where you started to your target.',
};

const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' });
const count = (c: Category, goal: number) => Math.min(c.current, goal);

export function badgeStory(c: Category, tier: Tier, goals: Goals) {
  const why = tier.earned
    ? `You earned it on ${day(tier.earned)}.`
    : c.key === 'weight' ? 'Not reached yet. Your weigh-ins move you towards it.' : `Not earned yet: ${count(c, tier.goal)} of ${tier.goal} ${c.unit}.`;
  const next = nextTier(c);
  let more = 'You have every badge in this set.';
  if (next && c.key === 'weight') more = `Next milestone: ${next.label}.`;
  else if (next) {
    const left = Math.max(1, next.goal - c.current);
    const unit = c.unit.split(' ')[0];
    const one: Partial<Record<Category['key'], string>> = { streak: 'day in a row', water: 'goal day', steps: 'goal day', food: 'day', month: 'session this month' };
    more = `Next: ${next.label}. ${left} more ${left === 1 ? one[c.key] ?? unit.replace(/s$/, '') : c.unit} to go.`;
  }
  return { what: WHAT[c.key](goals), why, more };
}
