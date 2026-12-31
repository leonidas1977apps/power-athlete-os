import { useState } from 'react';
import { useApp } from '../data';
import { mealLines } from '../engine/diet';
import type { DayPlan } from '../engine/plan';
import { prefs } from '../lib/prefs';
import Icon from './Icons';
import { Button, Card } from './ui';

/** The order to eat in. A thumbs up folds it away until tomorrow. */
export default function MealCard({ plan }: { plan: DayPlan }) {
  const { protocol, today, state } = useApp();
  const [seen, setSeen] = useState(prefs.mealSeen);
  if (plan.nutrition === 'fast') return null;
  if (seen === today) {
    return (
      <button type="button" onClick={() => { prefs.setMealSeen(''); setSeen(''); }} className="card flex min-h-11 w-full items-center gap-2 rounded-2xl border border-line bg-surface px-3 text-left text-sm">
        <Icon name="food" className="h-4 w-4 text-food" /><span className="min-w-0 flex-1 font-semibold">Meal sequence</span><span className="text-xs font-bold text-muted">Show</span>
      </button>
    );
  }
  return (
    <Card title="Meal sequence" info="mealSequence">
      <ol className="list-decimal pl-5 text-sm">{mealLines(protocol.mealSequence, state.profile?.diet, state.profile?.allergens).map((s) => <li key={s}>{s}</li>)}</ol>
      {plan.protein === protocol.protein.training && protocol.protein.leucineG && <p className="mt-2 text-sm">{protocol.protein.pulses} protein pulses, each with at least {protocol.protein.leucineG}g leucine.</p>}
      {protocol.dailyTargets.length > 0 && <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold">Daily targets</summary>
        <dl className="mt-2 space-y-1">{protocol.dailyTargets.map((t) => <div key={t.label}><dt className="inline font-semibold">{t.label}: </dt><dd className="inline text-muted">{t.value}</dd></div>)}</dl>
      </details>}
      <div className="mt-3 flex justify-end">
        <Button aria-label="Got it, hide until tomorrow" title="Got it" onClick={() => { prefs.setMealSeen(today); setSeen(today); }}><Icon name="thumb" className="h-5 w-5" /></Button>
      </div>
    </Card>
  );
}
