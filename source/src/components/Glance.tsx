// The short cards at the top of Today: one figure each, with a tap through to the rest.
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { guard } from '../engine/targets';
import { waterGoal } from '../lib/waterGoal';
import { fmtDate } from '../engine/dates';
import Icon from './Icons';
import Rolled from './Rolled';
import Spark from './Spark';
import { Button, Card } from './ui';
import { Hero, useSimple } from './Simple';

const log = (kind: 'water' | 'body') => dispatchEvent(new CustomEvent('athlete-os:log', { detail: kind }));
const more = 'min-h-11 -my-3 text-xs font-semibold text-muted';

export function WaterCard() {
  const { daily, today, state } = useApp();
  const simple = useSimple();
  const goal = waterGoal(state.profile);
  const ml = daily.find((d) => d.date === today)?.water ?? 0;
  // Read the stored figure, so two quick taps both count.
  const add = () => void db.transaction('rw', db.daily, async () => {
    const now = (await db.daily.get(today))?.water ?? 0;
    await saveDaily(today, { water: Math.min(10_000, now + 250) });
  });
  return (
    <Card title="Water" info="water" right={<button type="button" className={more} onClick={() => log('water')}>Goal {goal.toLocaleString('en-GB')} ml ›</button>}>
      {simple ? (
        <>
          <Hero figure={ml.toLocaleString('en-GB')} of={goal.toLocaleString('en-GB')} note={ml >= goal ? 'ml · goal reached' : `ml · ${(goal - ml).toLocaleString('en-GB')} to go`} share={ml / goal} colour="var(--color-water)" />
          <Button variant="primary" className="mt-3 w-full" onClick={add}>+ 250 ml</Button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p><span className="text-4xl font-bold tracking-tight tabular-nums"><Rolled id={`glance water ${today}`} value={ml} format={(x) => Math.round(x).toLocaleString('en-GB')} /></span> <span className="text-sm text-muted">ml</span></p>
            <Button variant="primary" className="flex-none" onClick={add}>+ 250 ml</Button>
          </div>
          <div role="progressbar" aria-label="Water today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(ml, goal)} className="mt-3 h-3 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-water transition-all motion-reduce:transition-none" style={{ width: `${Math.min(100, (ml / goal) * 100)}%` }} />
          </div>
        </>
      )}
    </Card>
  );
}

export function WeightCard() {
  const { scans, state, athlete, today } = useApp();
  const p = state.profile;
  if (p && guard(p).hideNumbers) return null;
  const weighed = scans.filter((s) => s.device === 'Hume' && s.weightKg != null).sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  const latest = weighed.at(-1);
  // Setup records the starting weight as the target when the goal is not about weight, which is no target at all.
  // None is shown under 18, or one that would mean losing when that is not safe.
  const set = athlete.target.weightKg;
  const real = !!set && !(p && set === p.weightKg);
  const target = latest && real && !(p && (p.age < 18 || (guard(p).noDeficit && set < latest.weightKg!))) ? set : undefined;
  const gap = target ? latest!.weightKg! - target : 0;
  return (
    <Card title={<span className="flex items-center gap-2 text-body"><Icon name="weight" className="h-4 w-4" />Weight</span>} right={<a href="#trends" className={`inline-block content-center ${more}`}>Trend ›</a>}>
      {latest ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <p><span className="text-4xl font-bold tracking-tight tabular-nums">{latest.weightKg!.toFixed(1)}</span> <span className="text-sm text-muted">kg</span></p>
            <Spark className="text-body" points={weighed.map((s) => s.weightKg!)} label={`Your last ${weighed.length} weigh-ins, from ${weighed[0].weightKg} to ${latest.weightKg} kg`} />
          </div>
          <p className="mt-2 text-xs text-muted">
            {latest.date === today ? 'Weighed today' : `Weighed ${fmtDate(latest.date, { day: 'numeric', month: 'short' })}`}
            {target ? (Math.abs(gap) < 0.5 ? ' · at your target' : ` · ${Math.abs(gap).toFixed(1)} kg to your target of ${target} kg`) : ''}
          </p>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">No weigh-ins yet.</p>
          <Button onClick={() => log('body')}>Log weight</Button>
        </div>
      )}
    </Card>
  );
}
