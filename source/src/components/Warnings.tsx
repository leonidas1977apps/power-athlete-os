import { useApp, useNow } from '../data';
import { eatingWindow, toMin } from '../engine/eating';
import { dayPlan } from '../engine/plan';
import { foodWarnings } from '../engine/warnings';
import type { FoodEntry } from '../types';
import { nutritionOf } from './Eating';
import { useGoal } from './GoalMeter';
import { Banner } from './ui';

/** What to watch about a day's food. `extra` is a meal not yet saved. */
export default function Warnings({ date, extra }: { date: string; extra?: Partial<FoodEntry>[] }) {
  const { daily, state, protocol, today } = useApp();
  const goal = useGoal(date);
  const clock = useNow(60_000);
  if (!goal) return null;
  const plan = dayPlan(date, { state, protocol, today });
  const own = state.eating && eatingWindow(date, nutritionOf(state, protocol, today), state.eating);
  const usual = plan.nutrition === '18:6' || plan.nutrition === '16:8' || plan.nutrition === 'omad' ? protocol.windows[plan.nutrition] : null;
  const list = foodWarnings({
    entries: daily.find((d) => d.date === date)?.foods ?? [],
    extra,
    targets: goal.t,
    fasting: goal.fasting,
    now: date === today ? clock.getHours() * 60 + clock.getMinutes() : undefined,
    window: own ?? (usual ? { open: toMin(usual.start), close: toMin(usual.end) } : null),
  });
  if (!list.length) return null;
  return (
    <div role="status" className="space-y-2" data-find="warnings">
      {list.map((w) => <Banner key={w.key} tone={w.tone} title={w.title}><p>{w.text}</p></Banner>)}
    </div>
  );
}
