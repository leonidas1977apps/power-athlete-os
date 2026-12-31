import { useApp } from '../../data';
import { badges } from '../../engine/badges';
import { journey } from '../../engine/journey';
import { STEPS } from '../../engine/activity';
import { waterGoal } from '../../lib/waterGoal';

/** The road to the target and every badge, worked out from the records as they stand. */
export function useGoals(pace?: number) {
  const { daily, scans, state, today } = useApp();
  const road = journey(state.profile, scans, state.injuries, today, pace);
  const list = badges({ daily, scans, today, waterGoal: waterGoal(state.profile), stepGoal: state.stepGoal ?? STEPS.suggested, journey: road });
  return { road, list };
}
