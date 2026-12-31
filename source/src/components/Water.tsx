import { useState } from 'react';
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { GOALS_ML, MILESTONES, progress, recommendedWater, streak } from '../engine/water';
import { prefs } from '../lib/prefs';
import { Button, Card, Field } from './ui';
import Rolled from './Rolled';

export default function Water({ date }: { date: string }) {
  const { daily, today, state } = useApp();
  const [chosen, setChosen] = useState(prefs.waterGoal);
  const advised = recommendedWater(state.profile);
  const goal = chosen || advised;
  const choices = [...new Set([...GOALS_ML, advised, goal])].sort((a, b) => a - b);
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
      <p><span className="text-4xl font-bold tracking-tight tabular-nums"><Rolled id={`water ${date}`} value={ml} format={(x) => (x / 1000).toFixed(2)} /></span> <span className="text-sm text-muted">of {goal / 1000} litres · {Math.round((ml / goal) * 100)}%</span></p>
      <div role="progressbar" aria-label="Water today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(ml, goal)} className="relative mt-2 h-4 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full bg-water transition-all" style={{ width: `${p.share * 100}%` }} />
        {[25, 50, 75].map((x) => <span key={x} aria-hidden className="absolute inset-y-0 w-0.5 bg-bg" style={{ left: `${x}%` }} />)}
      </div>
      <ol className="mt-1 grid grid-cols-4 text-right text-xs">
        {MILESTONES.map(([at], i) => <li key={at} className={i < p.reached ? 'font-bold text-volt' : 'text-muted'}>{i < p.reached ? '✓ ' : ''}{at * 100}%</li>)}
      </ol>
      <p role="status" className="mt-2 text-sm font-semibold">{p.reached === 4 ? 'Goal reached. No need to force any more.' : `${p.label ? `${p.label}. ` : ''}${p.toNext} ml to ${MILESTONES[p.reached][0] * 100}%.`}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button className="!min-h-11 !px-1 !py-1 whitespace-nowrap" onClick={() => add(250)}>+250 ml</Button>
        <Button className="!min-h-11 !px-1 !py-1 whitespace-nowrap" onClick={() => add(500)}>+500 ml</Button>
        <Button className="!min-h-11 !px-1 !py-1 whitespace-nowrap" disabled={!ml} onClick={() => add(-250)}>−250 ml</Button>
      </div>
      {run > 0 && <p className="mt-2 text-xs text-muted">{run} day{run === 1 ? '' : 's'} in a row at your goal.</p>}
      {state.profile?.health.includes('condition') && <p className="mt-2 text-sm text-warn">▲ With a heart or kidney condition, agree your daily fluid amount with your doctor first.</p>}
      <Field label="Daily goal">
        <select value={goal} onChange={(e) => { const g = Number(e.target.value); prefs.setWaterGoal(g); setChosen(g); }}>
          {choices.map((g) => <option key={g} value={g}>{g / 1000} litres{g === advised ? ' (recommended)' : ''}</option>)}
        </select>
      </Field>
    </Card>
  );
}
