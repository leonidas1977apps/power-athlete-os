import { useApp } from '../../data';
import { badges } from '../../engine/badges';
import { journey } from '../../engine/journey';
import { STEPS } from '../../engine/activity';
import { waterGoal } from '../../lib/waterGoal';
import { SLEEP_GOAL } from '../../lib/sleepGoal';
import { guard } from '../../engine/targets';

/** The road to the target and every badge, worked out from the records as they stand. */
export function useGoals(pace?: number) {
  const { daily, scans, state, today } = useApp();
  const road = journey(state.profile, scans, state.injuries, today, pace);
  const goals = { waterGoal: waterGoal(state.profile), stepGoal: state.stepGoal ?? STEPS.suggested, sleepGoal: state.sleepGoal ?? SLEEP_GOAL };
  const list = badges({ daily, scans, today, waterGoal: goals.waterGoal, stepGoal: goals.stepGoal, sleepGoal: goals.sleepGoal, journey: road });
  // Weight stays out of sight for anyone figures are hidden from.
  const hidden = !!state.profile && guard(state.profile).hideNumbers;
  return { road, goals, list, shown: list.filter((c) => !(hidden && (c.key === 'weight' || c.key === 'weighIns'))) };
}
