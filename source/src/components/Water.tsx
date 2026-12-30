import { useState } from 'react';
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { DEFAULT_GOAL, GOALS_ML, MILESTONES, progress, streak } from '../engine/water';
import { prefs } from '../lib/prefs';
import { Button, Card, Field } from './ui';

export default function Water({ date }: { date: string }) {
  const { daily, today, state } = useApp();
  const [goal, setGoal] = useState(() => prefs.waterGoal() || DEFAULT_GOAL);
  const ml = daily.find((d) => d.date === date)?.water ?? 0;
  const p = progress(ml, goal);
  const run = streak(daily, goal, today);
  // Read the stored figure, so two quick taps both count.
  const add = (n: number) => void db.transaction('rw', db.daily, async () => {
    const now = (await db.daily.get(date))?.water ?? 0;
    await saveDaily(date, { water: Math.min(10_000, Math.max(0, now + n)) || undefined });
  });
  return (
    <Card title="Water" info="water">
      <p><span className="text-4xl font-black tracking-tight tabular-nums">{(ml / 1000).toFixed(2)}</span> <span className="text-sm text-muted">of {goal / 1000} litres</span></p>
      <div role="progressbar" aria-label="Water today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(ml, goal)} className="relative mt-2 h-4 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-s1 transition-all" style={{ width: `${p.share * 100}%` }} />
        {[25, 50, 75].map((x) => <span key={x} aria-hidden className="absolute inset-y-0 w-0.5 bg-bg" style={{ left: `${x}%` }} />)}
      </div>
      <ol className="mt-1 grid grid-cols-4 text-right text-xs">
        {MILESTONES.map(([at], i) => <li key={at} className={i < p.reached ? 'font-bold text-volt' : 'text-muted'}>{i < p.reached ? '✓ ' : ''}{(at * goal) / 1000} L</li>)}
      </ol>
      <p role="status" className="mt-2 text-sm font-semibold">{p.reached === 4 ? 'Goal reached. No need to force any more.' : `${p.label ? `${p.label}. ` : ''}${p.toNext} ml to your next milestone.`}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button variant="primary" onClick={() => add(250)}>+ 250 ml</Button>
        <Button variant="primary" onClick={() => add(500)}>+ 500 ml</Button>
        <Button disabled={!ml} onClick={() => add(-250)}>− 250 ml</Button>
      </div>
      {run > 0 && <p className="mt-2 text-xs text-muted">{run} day{run === 1 ? '' : 's'} in a row at your goal.</p>}
      {state.profile?.health.includes('condition') && <p className="mt-2 text-sm text-warn">▲ With a heart or kidney condition, agree your daily fluid amount with your doctor first.</p>}
      <Field label="Daily goal">
        <select value={goal} onChange={(e) => { prefs.setWaterGoal(Number(e.target.value)); setGoal(Number(e.target.value)); }}>
          {GOALS_ML.map((g) => <option key={g} value={g}>{g / 1000} litres</option>)}
        </select>
      </Field>
    </Card>
  );
}
