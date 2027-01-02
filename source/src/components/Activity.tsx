import { useState } from 'react';
import { useApp } from '../data';
import { patchState } from '../db';
import { STEPS, stepsLine } from '../engine/activity';
import { guard } from '../engine/targets';
import { addDays } from '../engine/dates';
import Spark from './Spark';
import type { Daily } from '../types';
import { Sheet } from './Info';
import MiniWeek from './MiniWeek';
import { plannedBurn } from '../engine/energy';
import Rolled from './Rolled';
import StepSlider from './StepSlider';
import SyncHealth from './SyncHealth';
import { Hero, Tiles, WeekRings, useSimple } from './Simple';
import { Button, Card, Expander } from './ui';

const n = (x: number) => Math.round(x).toLocaleString('en-GB');
const bar = 'mt-2 flex h-3 overflow-hidden rounded-full bg-raised';
const grow = 'transition-[width] duration-700 motion-reduce:transition-none';

/** The figures recorded in the same seven days as the bars, oldest first. */
const lastWeek = (daily: Daily[], today: string, pick: (d: Daily) => number | undefined) =>
  daily.filter((d) => d.date > addDays(today, -7) && d.date <= today).sort((a, b) => a.date.localeCompare(b.date)).flatMap((d) => pick(d) || []);

export function StepsCard() {
  const { daily, state, today } = useApp();
  const steps = daily.find((d) => d.date === today)?.steps;
  const goal = state.stepGoal ?? STEPS.suggested;
  const [editing, setEditing] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const simple = useSimple();
  const walked = lastWeek(daily, today, (d) => d.steps);
  return (
    <Card title="Steps" info="steps">
      {simple ? (
        <>
          <Hero figure={n(steps ?? 0)} of={n(goal)} note={steps == null ? 'Nothing synced for today yet.' : stepsLine(steps, goal)} share={(steps ?? 0) / goal} colour="var(--color-accent2)" />
          <WeekRings label="Steps" pick={(d) => d.steps} goal={goal} colour="var(--color-accent2)" />
        </>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <p><span className="text-4xl font-bold tracking-tight tabular-nums"><Rolled id={`steps ${today}`} value={steps ?? 0} format={n} /></span> <span className="whitespace-nowrap text-sm text-muted">of {n(goal)}</span></p>
            <Spark className="text-accent2" points={walked} label={`Steps on the last ${walked.length} days recorded: ${walked.map(n).join(', ')}. Goal ${n(goal)}.`} />
          </div>
          <div aria-hidden className={bar}><div className={`fab ${grow}`} style={{ width: `${Math.min(100, ((steps ?? 0) / goal) * 100)}%` }} /></div>
          <p className="mt-1 text-sm text-muted">{steps == null ? 'Nothing synced for today yet.' : stepsLine(steps, goal)}</p>
          <MiniWeek label="Steps" pick={(d) => d.steps} goal={goal} colour="bg-accent2" />
        </>
      )}
      <SyncHealth />
      {open && (
        <div id="steps-detail" className="mt-3 border-t border-line py-3">
          <Button className="w-full" onClick={() => setEditing(goal)}>{state.stepGoal ? 'Change my step goal' : 'Set my step goal'}</Button>
        </div>
      )}
      <div className="mt-2 -mb-3"><Expander open={open} onToggle={() => setOpen(!open)} controls="steps-detail" label="step goal options" /></div>
      {editing != null && (
        <Sheet title="Daily step goal" onClose={() => setEditing(null)} actions={<><Button onClick={() => setEditing(null)}>Cancel</Button><Button variant="primary" onClick={() => { void patchState({ stepGoal: editing }); setEditing(null); }}>Save goal</Button></>}>
          <StepSlider value={editing} onChange={setEditing} />
        </Sheet>
      )}
    </Card>
  );
}

export function BurnCard() {
  const { daily, state, today, protocol, scans } = useApp();
  const simple = useSimple();
  const planned = (date: string) => plannedBurn(date, { state, protocol, today, daily, scans });
  // Calorie figures stay hidden from anyone they are hidden from elsewhere.
  if (state.profile && guard(state.profile).hideNumbers) return null;
  const d = daily.find((x) => x.date === today);
  const burned = lastWeek(daily, today, (x) => x.burnKcal);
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
      {simple ? (
        <>
          <Hero figure={n(total)} note={total ? 'kcal so far · ring shows the active share' : 'Nothing synced for today yet.'} share={total ? active / total : 0} colour="var(--color-train)" />
          <Tiles items={[{ label: 'Resting', figure: n(resting), colour: 'var(--color-body)' }, { label: 'Active', figure: n(active), colour: 'var(--color-train)' }]} />
          <WeekRings label="Energy burned" pick={(x) => x.burnKcal} goal={planned} colour="var(--color-train)" />
          <p className="text-xs text-muted">Each ring fills towards that day’s planned burn.</p>
        </>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <p><span className="text-4xl font-bold tracking-tight tabular-nums"><Rolled id={`burn ${today}`} value={total} format={n} /></span> <span className="whitespace-nowrap text-sm text-muted">kcal so far</span></p>
            <Spark className="text-train" points={burned} label={`Energy burned on the last ${burned.length} days recorded: ${burned.map(n).join(', ')} kcal.`} />
          </div>
          <div aria-hidden className={bar}>
            <div className={`bg-body ${grow}`} style={{ width: part(resting) }} />
            <div className={`bg-train ${grow}`} style={{ width: part(active) }} />
          </div>
          <dl className="mt-2 space-y-1 text-sm">
            {row('Resting (basal metabolic)', resting, 'bg-body')}
            {row('Active', active, 'bg-train')}
          </dl>
          {!total && <p className="mt-1 text-sm text-muted">Nothing synced for today yet.</p>}
          <MiniWeek label="Energy burned" pick={(x) => x.burnKcal} goal={planned} colour="bg-train" />
        </>
      )}
      <SyncHealth />
    </Card>
  );
}
