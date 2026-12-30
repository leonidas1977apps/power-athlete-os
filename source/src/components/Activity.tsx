import { useState } from 'react';
import { useApp } from '../data';
import { patchState } from '../db';
import { STEPS, stepsLine } from '../engine/activity';
import { guard } from '../engine/targets';
import { Sheet } from './Info';
import MiniWeek from './MiniWeek';
import Rolled from './Rolled';
import StepSlider from './StepSlider';
import SyncHealth from './SyncHealth';
import { Button, Card } from './ui';

const n = (x: number) => Math.round(x).toLocaleString('en-GB');
const bar = 'mt-2 flex h-3 overflow-hidden rounded-full bg-raised';
const grow = 'transition-[width] duration-700 motion-reduce:transition-none';

export function StepsCard() {
  const { daily, state, today } = useApp();
  const steps = daily.find((d) => d.date === today)?.steps;
  const goal = state.stepGoal ?? STEPS.suggested;
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <Card title="Steps" info="steps">
      <div className="flex items-end justify-between gap-3">
        <p><span className="text-5xl font-bold tracking-tight tabular-nums"><Rolled id={`steps ${today}`} value={steps ?? 0} format={n} /></span> <span className="text-sm text-muted">of {n(goal)}</span></p>
        <button type="button" onClick={() => setEditing(goal)} className="min-h-11 flex-none text-sm font-semibold underline">{state.stepGoal ? 'Change goal' : 'Set my goal'}</button>
      </div>
      <div aria-hidden className={bar}><div className={`fab ${grow}`} style={{ width: `${Math.min(100, ((steps ?? 0) / goal) * 100)}%` }} /></div>
      <p className="mt-1 text-sm text-muted">{steps == null ? 'Nothing synced for today yet.' : stepsLine(steps, goal)}</p>
      <MiniWeek label="Steps" pick={(d) => d.steps} goal={goal} colour="bg-accent2" />
      <SyncHealth />
      {editing != null && (
        <Sheet title="Daily step goal" onClose={() => setEditing(null)} actions={<><Button onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => { void patchState({ stepGoal: editing }); setEditing(null); }}>Save goal</Button></>}>
          <StepSlider value={editing} onChange={setEditing} />
        </Sheet>
      )}
    </Card>
  );
}

export function BurnCard() {
  const { daily, state, today } = useApp();
  // Calorie figures stay hidden from anyone they are hidden from elsewhere.
  if (state.profile && guard(state.profile).hideNumbers) return null;
  const d = daily.find((x) => x.date === today);
  const active = d?.activeKcal ?? 0;
  const total = Math.max(d?.burnKcal ?? 0, active);
  const resting = total - active;
  const part = (x: number) => `${total ? (x / total) * 100 : 0}%`;
  const row = (label: string, value: number, dot: string) => (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-2"><span aria-hidden className={`h-2.5 w-2.5 rounded-full ${dot}`} />{label}</dt><dd className="font-bold tabular-nums">{n(value)}</dd>
    </div>
  );
  return (
    <Card title="Energy burned" info="energyBurned">
      <p><span className="text-5xl font-bold tracking-tight tabular-nums"><Rolled id={`burn ${today}`} value={total} format={n} /></span> <span className="text-sm text-muted">kcal so far</span></p>
      <div aria-hidden className={bar}>
        <div className={`bg-body ${grow}`} style={{ width: part(resting) }} />
        <div className={`bg-train ${grow}`} style={{ width: part(active) }} />
      </div>
      <dl className="mt-2 space-y-1 text-sm">
        {row('Resting (basal metabolic)', resting, 'bg-body')}
        {row('Active', active, 'bg-train')}
      </dl>
      {!total && <p className="mt-1 text-sm text-muted">Nothing synced for today yet.</p>}
      <MiniWeek label="Energy burned" pick={(x) => x.burnKcal} colour="bg-train" />
      <SyncHealth />
    </Card>
  );
}
