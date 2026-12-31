import { useApp } from '../../data';
import { badges } from '../../engine/badges';
import { journey } from '../../engine/journey';
import { STEPS } from '../../engine/activity';
import { waterGoal } from '../../lib/waterGoal';
import { sleepGoalFor } from '../../lib/sleepGoal';
import { hidesNumbers } from '../../engine/targets';

/** The road to the target and every badge, worked out from the records as they stand. */
export function useGoals(pace?: number) {
  const { daily, scans, state, today } = useApp();
  const road = journey(state.profile, scans, state.injuries, today, pace);
  const goals = { waterGoal: waterGoal(state.profile), stepGoal: state.stepGoal ?? STEPS.suggested, sleepGoal: sleepGoalFor(state.sleepGoal, state.profile?.age) };
  const list = badges({ daily, scans, today, waterGoal: goals.waterGoal, stepGoal: goals.stepGoal, sleepGoal: goals.sleepGoal, journey: road });
  // Weight stays out of sight for anyone figures are hidden from.
  const hidden = hidesNumbers(state.profile);
  // No badges at all after an eating disorder history, and none for weighing yourself under 18.
  const teen = !!state.profile && state.profile.age < 18;
  return { road, goals, list, shown: hidden ? [] : list.filter((c) => !(teen && (c.key === 'weighIns' || c.key === 'weight'))) };
}
