import { useState, type ReactNode } from 'react';
import { useApp } from '../data';
import { Card } from './ui';
import Rolled from './Rolled';
import Spark from './Spark';
import { Hero, Tiles, useSimple } from './Simple';
import { addDays } from '../engine/dates';
import InfoButton from './Info';
import { totals, type Macros } from '../engine/food';
import { GOALS, guard, targets, type Targets } from '../engine/targets';
import { workoutBurn, type Burn } from '../engine/energy';
import { dayPlan } from '../engine/plan';
import { dietShares } from '../engine/dnaPlan';
import { healing, rebalance } from '../engine/journal';
import { movingAverage } from '../engine/trends';
import type { FoodEntry } from '../types';

/** Today's targets, from the profile, the latest weigh-ins and what has been logged. */
export function useGoal(date: string): { t: Targets; fasting: boolean; healing: boolean; trim: number; burnFrom: Burn['from'] | 'logged' | 'usual'; fromDna: boolean } | null {
  const { state, protocol, daily, scans, today, genetics } = useApp();
  const p = state.profile;
  if (!p || guard(p).hideNumbers) return null;
  const log = daily.find((d) => d.date === date);
  const plan = dayPlan(date, { state, protocol, today });
  const weights = scans.filter((s) => s.device === 'Hume' && s.weightKg != null).map((s) => ({ date: s.date, value: s.weightKg! }));
  const kg = movingAverage(weights, date) ?? p.weightKg;
  const burn = workoutBurn(log?.workout, p, kg, log?.intensity);
  const context = { kg, workoutKcal: burn?.kcal, trained: log?.intensity, maintenance: plan.diet.inBreak, healing: healing(state.injuries, date), shares: dietShares(genetics, p) };
  const fromDna = Object.values(context.shares).some(Boolean);
  const usual = targets(p, context);
  const t = targets(p, { ...context, trim: rebalance(date, state.events, daily, usual.kcal) });
  return { t, fasting: plan.nutrition === 'fast', healing: context.healing, trim: usual.kcal - t.kcal, burnFrom: burn?.from ?? (log?.intensity ? 'logged' : 'usual'), fromDna };
}

interface Row { key: string; label: string; value: number; extra: number; goal?: number; kind: 'limit' | 'aim' | 'info'; unit: string }

const MACRO_COLOUR: Record<string, string> = { protein: 'bg-protein', carbs: 'bg-carbs', fat: 'bg-fat' };

function Bar({ r, small }: { r: Row; small?: boolean }) {
  const after = r.value + r.extra;
  const scale = Math.max(r.goal ?? after, after, 1);
  const over = r.kind === 'limit' && r.goal != null && after > r.goal;
  const met = r.kind === 'aim' && r.goal != null && after >= r.goal;
  const colour = over ? 'bg-critical' : (MACRO_COLOUR[r.key] ?? 'bg-volt');
  const fmt = (n: number) => (r.unit === 'kcal' ? Math.round(n).toLocaleString('en-GB') : Math.round(n * 10) / 10);
  // Grams sit tight against the figure; other units keep their space.
  const unit = r.unit === 'g' ? 'g' : ` ${r.unit}`;
  const note = r.goal == null ? '' : over ? `${fmt(after - r.goal)}${unit} over` : met ? '✓ reached' : `${fmt(r.goal - after)}${unit} remaining`;
  return (
    <div>
      <div className={`flex items-baseline justify-between gap-2 ${small ? 'text-xs' : 'text-sm'}`}>
        <span className="font-semibold">{r.label}</span>
        {note
          ? <span className={`text-right font-bold tabular-nums ${over ? 'text-critical' : ''}`}>{over ? '■ ' : ''}{note}</span>
          : <span className="text-right tabular-nums">{fmt(after)}{unit}</span>}
      </div>
      <div aria-hidden className={`mt-1 flex overflow-hidden rounded-full bg-raised ${small ? 'h-1.5' : 'h-2.5'}`}>
        <div className={colour} style={{ width: `${(r.value / scale) * 100}%` }} />
        {r.extra > 0 && <div className={`${colour} opacity-45`} style={{ width: `${(r.extra / scale) * 100}%` }} />}
      </div>
      {r.goal != null && <p className="mt-0.5 text-xs text-muted tabular-nums">{fmt(after)}{unit} of {fmt(r.goal)}{unit} consumed{r.extra > 0 ? ' with this' : ''}</p>}
    </div>
  );
}

const FROM = { recorded: 'from your workouts', estimated: 'estimated from your workouts', logged: 'estimated from your session', usual: 'your usual week, until you record one' };
const n = (x: number) => Math.round(x).toLocaleString('en-GB');

/** What you burn, what your goal changes, and where the day ends up. */
function Energy({ date, eaten }: { date: string; eaten: number }) {
  const { state, today } = useApp();
  const goal = useGoal(date);
  const p = state.profile;
  if (!goal || !p) return null;
  const { t, burnFrom } = goal;
  // Rounding the target to the nearest ten is not a change worth showing.
  const gap = Math.abs(t.kcal - t.burn) < 10 ? 0 : t.kcal - t.burn;
  const past = date < today;
  const net = eaten - t.burn;
  const line = (label: ReactNode, value: string, note?: string, total?: boolean) => (
    <div className={`flex items-baseline justify-between gap-3 ${total ? 'border-t border-line pt-1 font-bold' : ''}`}>
      <dt>{label}{note && <span className="block text-xs font-normal text-muted">{note}</span>}</dt><dd className="tabular-nums">{value}</dd>
    </div>
  );
  const word = (x: number) => (Math.abs(x) <= 100 ? 'about level with what you burn' : x < 0 ? `${n(-x)} kcal below what you burn (a deficit)` : `${n(x)} kcal above what you burn (a surplus)`);
  return (
    <section aria-label="Energy balance" className="rounded-xl bg-raised p-3 text-sm">
      <dl className="space-y-1">
        {line('At rest', n(t.resting))}
        {line(<span className="flex items-center gap-1.5">Daily life (NEAT)<InfoButton topic="neat" /></span>, `+ ${n(t.daily)}`)}
        {line('Exercise', `+ ${n(t.exercise)}`, FROM[burnFrom])}
        {line(past ? 'You burned about' : 'You burn about', n(t.burn), undefined, true)}
        {line(`Goal: ${GOALS[p.goal].label.toLowerCase()}`, gap === 0 ? '0' : `${gap < 0 ? '−' : '+'} ${n(Math.abs(gap))}`, p.kcalTarget ? 'you set your own target, so exercise does not change it' : undefined)}
        {line('Eat', n(t.kcal), undefined, true)}
      </dl>
      <p className="mt-2 font-semibold">
        {past
          ? eaten ? `You finished ${word(net)}.` : 'No food logged, so there is no balance for this day.'
          : net > 100 ? `So far you are ${word(net)}.` : `Eat to target and you finish ${word(gap)}.`}
      </p>
      {t.exercise >= 1000 && <p className="mt-1 text-warn">That is a lot of exercise for one day. Eat enough and plan some rest.</p>}
    </section>
  );
}

/** The day against its targets. `extra` previews food that has not been saved yet. */
export function Meter({ date, entries, extra = [], headless }: { date: string; entries: FoodEntry[]; extra?: (Macros & { name?: string })[]; /** The card around it already shows the calories left. */ headless?: boolean }) {
  const goal = useGoal(date);
  const [open, setOpen] = useState(false);
  if (!goal) return null;
  const { t, fasting } = goal;
  const now = totals(entries);
  const add = totals(extra as FoodEntry[]);
  const row = (key: keyof typeof now, label: string, g: number | undefined, kind: Row['kind'], unit = 'g'): Row => ({ key, label, value: now[key], extra: add[key], goal: g, kind, unit });
  const missing = [...entries, ...extra].some((e) => e.sugar == null || e.fibre == null);
  const left = t.kcal - now.kcal - add.kcal;
  return (
    <div className="space-y-3">
      {fasting && <p className="text-sm font-semibold text-warn">Today is a planned fast day. These are your usual targets.</p>}
      {!headless && (
        <>
          <div aria-live="polite" className="flex items-end justify-between gap-3">
            <p><span className={`text-5xl font-bold tracking-tight tabular-nums ${left < 0 ? 'text-critical' : ''}`}><Rolled id={`kcal ${date}`} value={Math.abs(left)} format={n} /></span> <span className="text-sm text-muted">kcal {left < 0 ? 'over' : 'remaining'}{extra.length > 0 ? ' after this' : ''}</span></p>
            <p className="flex-none text-right text-sm whitespace-nowrap text-muted tabular-nums">{Math.round(now.kcal + add.kcal).toLocaleString('en-GB')} consumed<br />{t.kcal.toLocaleString('en-GB')} target</p>
          </div>
          <div aria-hidden className="flex h-3 overflow-hidden rounded-full bg-raised">
            <div className={`transition-[width] duration-700 motion-reduce:transition-none ${left < 0 ? 'bg-critical' : 'bg-food'}`} style={{ width: `${Math.min(100, (now.kcal / t.kcal) * 100)}%` }} />
            {add.kcal > 0 && <div className={`opacity-45 ${left < 0 ? 'bg-critical' : 'bg-food'}`} style={{ width: `${Math.max(0, Math.min(100 - (now.kcal / t.kcal) * 100, (add.kcal / t.kcal) * 100))}%` }} />}
          </div>
        </>
      )}
      {!extra.length && <Energy date={date} eaten={now.kcal} />}
      {extra.length > 0 && (
        <p className="text-sm font-semibold">
          {left >= 0 ? 'This fits your day.' : 'This goes past today\'s target. One day does not decide the result.'}
          {t.protein - now.protein - add.protein > 5 && ` ${Math.round(t.protein - now.protein - add.protein)}g protein still to find.`}
        </p>
      )}
      <Bar r={row('protein', 'Protein', t.protein, 'aim')} />
      <Bar r={row('carbs', 'Carbs', t.carbs, 'limit')} />
      <Bar r={row('fat', 'Fat', t.fat, 'limit')} />
      {goal.fromDna && <p className="text-xs text-muted">Some of these limits come from your DNA report. Biology, then DNA, shows which.</p>}
      {open && (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <p className="text-xs font-bold text-muted uppercase">Within carbs</p>
          <Bar small r={row('sugar', 'Total sugars', t.sugar, 'limit')} />
          <Bar small r={{ key: 'starch', label: 'Starch and other', value: Math.max(0, now.carbs - now.sugar), extra: Math.max(0, add.carbs - add.sugar), kind: 'info', unit: 'g' }} />
          <Bar small r={row('fibre', 'Fibre', t.fibre, 'aim')} />
          <p className="pt-1 text-xs font-bold text-muted uppercase">Within fat, and salt</p>
          <Bar small r={row('satFat', 'Saturated fat', t.satFat, 'limit')} />
          <Bar small r={row('salt', 'Salt', t.salt, 'limit')} />
          {missing && <p className="text-xs text-muted">Some foods have no figure for these, so the true totals may be higher.</p>}
        </div>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 text-sm font-semibold underline">{open ? 'Hide the detail' : 'Sugar, fibre, fats and salt'}</button>
    </div>
  );
}

export function GoalCard({ date }: { date: string }) {
  const { daily, state } = useApp();
  const simple = useSimple();
  const [open, setOpen] = useState(false);
  const goal = useGoal(date);
  const entries = daily.find((d) => d.date === date)?.foods ?? [];
  if (!state.profile) {
    return (
      <Card title="Today's food" info="dailyGoal">
        <p className="text-sm">Answer a few questions to get daily calorie and nutrient targets.</p>
        <a href="#setup" className="mt-3 inline-block rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">Set my goal</a>
      </Card>
    );
  }
  if (!goal) return null;
  const { t } = goal;
  const now = totals(entries);
  const left = t.kcal - now.kcal;
  // The last seven days with any food, for the line against the target.
  const eaten = daily.filter((d) => d.date <= date && d.date > addDays(date, -7)).sort((a, b) => a.date.localeCompare(b.date)).flatMap((d) => (d.foods?.length ? [totals(d.foods).kcal] : []));
  return (
    <Card title="Energy" info="dailyGoal" right={<span className="text-xs font-semibold text-muted">Target {n(t.kcal)} kcal</span>}>
      {simple ? (
        <>
          <Hero figure={n(Math.abs(left))} note={`kcal ${left < 0 ? 'over' : 'left'} · ${n(now.kcal)} eaten`} share={now.kcal / t.kcal} colour={left < 0 ? 'var(--color-critical)' : 'var(--color-food)'} tone={left < 0 ? 'text-critical' : ''} />
          <Tiles items={(['protein', 'carbs', 'fat'] as const).map((k) => ({ label: `${k[0].toUpperCase()}${k.slice(1)}`, figure: `${Math.round(now[k])}`, of: `${t[k]}g`, share: t[k] ? now[k] / t[k] : 0, colour: `var(--color-${k})` }))} />
        </>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <p><span className={`text-4xl font-bold tracking-tight tabular-nums ${left < 0 ? 'text-critical' : ''}`}><Rolled id={`glance kcal ${date}`} value={Math.abs(left)} format={n} /></span> <span className="text-sm text-muted">kcal {left < 0 ? 'over' : 'left'}</span></p>
            <Spark className="text-food" points={eaten} label={`Calories on the last ${eaten.length} days with food: ${eaten.map(n).join(', ')}. Target ${n(t.kcal)}.`} />
          </div>
          <div role="progressbar" aria-label="Calories today" aria-valuemin={0} aria-valuemax={t.kcal} aria-valuenow={Math.round(Math.min(now.kcal, t.kcal))} className="mt-3 h-3 overflow-hidden rounded-full bg-raised">
            <div className={`h-full rounded-full ${left < 0 ? 'bg-critical' : 'bg-food'}`} style={{ width: `${Math.min(100, (now.kcal / t.kcal) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted tabular-nums">Protein {Math.round(now.protein)} of {t.protein} g</p>
        </>
      )}
      {goal.trim > 0 && <p className="mt-2 text-sm">Today is {goal.trim} kcal gentler than usual, to even out a recent event.</p>}
      {goal.healing && <p className="mt-2 text-sm">You are healing, so any calorie cut is halved. Keep your protein up.</p>}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-1 min-h-11 text-sm font-semibold underline">{open ? 'Hide energy and macros' : 'Energy and macros'}</button>
      {open && (
        <div className="space-y-3 pt-2">
          <Meter date={date} entries={entries} headless />
          <p className="text-xs text-muted">Within about 100 kcal is on target.</p>
        </div>
      )}
    </Card>
  );
}
