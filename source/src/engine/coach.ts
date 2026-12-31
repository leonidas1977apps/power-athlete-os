// What kind of session to do today, from the goal and what is in the tank. Rules of thumb, not medical advice.
import type { Goal } from './targets';
import type { StarterReason } from './starter';
import type { Level } from './readiness';

export type Focus = 'recover' | 'gentle' | 'deload' | 'easy' | 'cardio' | 'volume' | 'heavy' | 'intervals';

export const FOCUS: Record<Focus, { title: string; how: string }> = {
  recover: { title: 'Recovery day', how: 'Rest, or a gentle 20 to 30 minute walk and some mobility.' },
  gentle: { title: 'Gentle session', how: 'Light, controlled movements. Stop each set with plenty left.' },
  deload: { title: 'Deload', how: 'Your usual exercises with about half the sets and lighter weights.' },
  easy: { title: 'Hold back: easy effort', how: 'Steady cardio you can talk through, or light technique work. No personal bests.' },
  cardio: { title: 'Cardio day', how: '30 to 45 minutes steady, at a pace where you can speak in short sentences.' },
  volume: { title: 'Volume day', how: '3 to 4 sets of 8 to 12 reps, stopping with 1 to 3 reps left.' },
  heavy: { title: 'Heavy day', how: 'Main lifts for 3 to 5 sets of 3 to 6 reps, long rests, stopping with 1 or 2 left.' },
  intervals: { title: 'Intense day', how: 'Warm up well, then short hard intervals with full easy recoveries.' },
};

export interface AdviceInput {
  goal: Goal;
  age: number;
  charge?: number;
  level: Level;
  deload: boolean;
  yesterdayHigh: boolean;
  starter: StarterReason | null;
  /** A medical condition or diabetes: no all-out efforts. */
  caution: boolean;
  /** Findings from a DNA report that are worth saying out loud. */
  dna?: { spacing?: string; aerobic?: string };
}

export function trainingAdvice({ goal, age, charge, level, deload, yesterdayHigh, starter, caution, dna }: AdviceInput): { focus: Focus; why: string[] } {
  const why: string[] = [];
  if (charge != null) why.push(`Readiness score ${charge} out of 100.`);
  const say = (focus: Focus, reason: string) => ({ focus, why: [...why, reason] });
  if (level === 'red' || (charge != null && charge < 25)) return say('recover', 'Your body is asking for rest today.');
  if (starter) return say('gentle', 'You are on the starter plan.');
  if (deload) return say('deload', 'This is your planned easy week.');
  if (level === 'amber' || (charge != null && charge < 50)) return say('easy', 'There is not much in the tank, so keep it easy.');

  const fresh = charge != null ? charge >= 75 : level === 'green';
  if (charge == null && level === 'pending') why.push('Add your readiness score or sleep for a sharper call.');
  const byGoal: Record<Goal, Focus> = { strength: 'heavy', muscle: 'volume', endurance: 'intervals', lose: 'intervals', fitness: 'intervals', health: 'cardio' };
  const steady: Record<Goal, Focus> = { strength: 'volume', muscle: 'volume', endurance: 'cardio', lose: 'volume', fitness: 'cardio', health: 'volume' };
  const aerobic = (focus: Focus) => (focus === 'cardio' && dna?.aerobic ? ' Your DNA report shows you respond well to it.' : '');
  if (yesterdayHigh) return say(steady[goal], `${dna?.spacing ? 'Yesterday was hard, and your DNA report asks for 48 hours before another.' : 'Yesterday was hard, so not another all-out day.'}${aerobic(steady[goal])}`);
  if (!fresh) return say(steady[goal], `A solid, moderate day for your goal.${aerobic(steady[goal])}`);
  const focus = byGoal[goal];
  if ((focus === 'intervals' && caution) || (focus === 'heavy' && age < 18)) return say(steady[goal], 'Kept moderate for your health or age.');
  return say(focus, 'You are fresh: a good day to push towards your goal.');
}
