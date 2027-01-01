// The training card on Today, and the screen that walks through the session one exercise at a time.
import { useEffect, useState } from 'react';
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { clip, DEMOS, demoFor, still } from '../content/demos';
import { adapt, soreOf } from '../engine/joints';
import { addDays } from '../engine/dates';
import { filled, lastTime, matches, tidy } from '../engine/workout';
import { sessionMinutes, type DayPlan, type PlannedExercise } from '../engine/plan';
import type { Daily, WorkoutExercise, WorkoutSet } from '../types';
import InfoButton, { Sheet } from './Info';
import TrainingAdvice from './TrainingAdvice';
import { Figure, RestBar } from './WorkoutTracker';
import { Badge, Banner, Button, Card, Chip, Expander } from './ui';

const LOAD = { H: 'Hard', M: 'Moderate', L: 'Easy' } as const;
const SHOWN = 4;
const REST = 90;
const skipped = (name: string) => name.startsWith('Skip today');

/** An exercise as it will be done today: the planned one, a joint swap, or the person's own swap. */
type Move = PlannedExercise & { shown: string };

// A swap made by hand lasts for the day.
const swapKey = () => `athlete-os:swaps:${db.name}`;
function readSwaps(date: string): Record<string, string> {
  try { const v = JSON.parse(localStorage.getItem(swapKey()) ?? 'null'); return v?.date === date ? v.map : {}; } catch { return {}; }
}

const doneSets = (daily: Daily[], date: string, name: string) => daily.find((d) => d.date === date)?.workout?.find((e) => matches(e.name, name))?.sets?.filter(filled).length ?? 0;

function Thumb({ name }: { name: string }) {
  const demo = demoFor(name);
  return demo
    ? <img src={still(demo)} alt="" loading="lazy" className="h-14 w-14 flex-none rounded-xl bg-raised object-cover" />
    : <span aria-hidden className="flex h-14 w-14 flex-none items-center justify-center rounded-xl bg-raised text-lg font-black text-muted">{name.charAt(0)}</span>;
}

function Row({ move, onOpen }: { move: Move; onOpen: () => void }) {
  const { daily, today } = useApp();
  const kg = lastTime(move.shown, daily, today)?.entry.sets?.filter(filled).at(-1)?.kg;
  const done = doneSets(daily, today, move.shown);
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 py-2 text-left">
        <Thumb name={move.shown} />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{move.shown}</span>
          <span className="block text-sm text-muted tabular-nums">{move.plannedSets ? `${move.plannedSets} × ${move.reps}` : 'Rest'}{kg ? ` · last ${kg} kg` : ''}</span>
          {move.shown !== move.name && <span className="block text-xs text-muted">Swapped from {move.name}</span>}
          {move.prehab && <span className="mt-1 block"><Badge tone="volt">Joint care</Badge></span>}
          {move.caution && <span className="block text-xs font-semibold text-warn">▲ {move.caution}</span>}
        </span>
        <span aria-hidden className={done ? 'text-sm font-black text-volt tabular-nums' : 'text-xl text-muted'}>{done ? `✓ ${done}` : '›'}</span>
      </button>
    </li>
  );
}

/** Same main muscle, not already in the session, and nothing a sore joint would object to. */
function alternatives(move: Move, moves: Move[], sore: ReturnType<typeof soreOf>): string[] {
  const muscle = demoFor(move.shown)?.muscle ?? demoFor(move.name)?.muscle;
  const used = new Set(moves.map((m) => demoFor(m.shown)?.id));
  return DEMOS.filter((d) => d.muscle === muscle && !used.has(d.id)).map((d) => d.names[0].replace(/^./, (c) => c.toUpperCase()))
    .filter((name) => { const a = adapt({ ...move, name }, sore); return !a.swappedFor && !a.caution; });
}

function Player({ move, index, count, options, onSwap, onNext, onClose }: {
  move: Move; index: number; count: number; options: string[]; onSwap: (name: string | null) => void; onNext: () => void; onClose: () => void;
}) {
  const { daily, today } = useApp();
  const name = move.shown;
  const demo = demoFor(name);
  const stored = daily.find((d) => d.date === today)?.workout?.find((e) => matches(e.name, name));
  const before = lastTime(name, daily, today)?.entry;
  const old = before?.sets?.filter(filled) ?? [];
  // The one sheet stays open from exercise to exercise, so what is typed is remembered against its exercise.
  const [typed, setTyped] = useState<{ name: string; sets: WorkoutSet[] }>();
  const sets: WorkoutSet[] = typed?.name === name ? typed.sets : Array.from({ length: Math.max(move.plannedSets || 1, stored?.sets?.length ?? 0) }, (_, i) => stored?.sets?.[i] ?? {});
  const setSets = (next: WorkoutSet[]) => setTyped({ name, sets: next });
  const [rest, setRest] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const seconds = stored?.rest ?? before?.rest ?? REST;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => { setSwapping(false); document.querySelector('[data-sheet-body]')?.scrollTo(0, 0); }, [name]);

  const save = async (next: WorkoutSet[]) => {
    setSets(next);
    const list = (await db.daily.get(today))?.workout ?? [];
    const at = list.findIndex((e) => matches(e.name, name));
    const entry: WorkoutExercise = tidy({ ...(list[at] ?? { id: crypto.randomUUID(), name, kind: 'strength', rest: seconds }), sets: JSON.parse(JSON.stringify(next)) });
    const workout = entry.sets?.length ? (at < 0 ? [...list, entry] : list.map((e, i) => (i === at ? entry : e))) : list.filter((_, i) => i !== at);
    await saveDaily(today, { workout: workout.length ? workout : undefined });
  };
  const setAt = (i: number, patch: WorkoutSet) => save(sets.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const tick = (i: number) => {
    const s = sets[i];
    if (s.done) return setAt(i, { done: false });
    // An empty box takes the set above or last time's figure, and failing both the bottom of the planned range.
    const from = sets[i - 1] ?? old[i] ?? old.at(-1);
    setAt(i, { reps: s.reps ?? from?.reps ?? (parseInt(move.reps, 10) || undefined), kg: s.kg ?? from?.kg, done: true });
    setRest(Date.now() + seconds * 1000);
  };

  return (
    <Sheet tall title={name} heading={<div><p className="text-xs text-muted">{index + 1} of {count}</p><h2 className="text-lg font-bold">{name}</h2></div>} onClose={onClose}
      footer={<div className="space-y-2">
        {rest && <RestBar until={rest} onAdd={() => setRest(rest + 15000)} onEnd={() => setRest(null)} />}
        <Button variant="primary" className="w-full" onClick={onNext}>{index + 1 < count ? 'Done, next exercise' : 'Finish session'}</Button>
      </div>}>
      {skipped(name) ? <p className="rounded-2xl bg-raised p-4">Leave {move.name.toLowerCase()} out today.</p> : <>
      {demo
        ? <video key={demo.id} src={clip(demo)} poster={still(demo)} autoPlay={!calm} controls={calm} loop muted playsInline className="h-[30dvh] min-h-44 w-full rounded-2xl bg-[#ececea] object-contain" aria-label={`Animation of ${name}`} />
        : <p className="rounded-2xl bg-raised p-4 text-muted">No animation for this one yet.</p>}
      {demo && <p>{demo.cue}</p>}
      {move.caution && <p className="font-semibold text-warn">▲ {move.caution}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-raised px-3 py-2 font-semibold">Rest {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
        <span className="rounded-full bg-raised px-3 py-2 font-semibold">{move.plannedSets ? `${move.plannedSets} × ${move.reps}` : move.reps}</span>
        {(options.length > 0 || name !== move.name) && <Chip on={swapping} onClick={() => setSwapping(!swapping)}>Swap</Chip>}
      </div>
      {swapping && <div className="flex flex-wrap gap-2 rounded-2xl border border-line p-3">
        {options.map((o) => <Button key={o} onClick={() => onSwap(o)}>{o}</Button>)}
        {name !== move.name && <Button onClick={() => onSwap(null)}>Back to the plan</Button>}
      </div>}
      <div className="grid grid-cols-[2.5rem_1fr_1fr_3rem] items-center gap-2 text-center">
        <span className="text-xs font-bold text-muted">SET</span><span className="text-xs font-bold text-muted">REPS</span><span className="text-xs font-bold text-muted">KG</span><span className="text-xs font-bold text-muted">DONE</span>
        {sets.map((s, i) => (
          <div key={`${name}-${i}`} className="contents">
            <span className="font-bold">{i + 1}</span>
            <Figure label={`Set ${i + 1} reps`} value={s.reps} placeholder={old[i]?.reps?.toString()} onChange={(reps) => setAt(i, { reps })} />
            <Figure label={`Set ${i + 1} weight in kg`} value={s.kg} placeholder={old[i]?.kg?.toString()} onChange={(kg) => setAt(i, { kg })} />
            <button type="button" aria-pressed={!!s.done} aria-label={`Set ${i + 1} done`} onClick={() => tick(i)} className={`h-11 rounded-xl text-lg font-black ${s.done ? 'bg-volt text-on-volt' : 'bg-raised text-muted'}`}>✓</button>
          </div>
        ))}
      </div>
      <Button onClick={() => setSets([...sets, {}])}>+ Add a set</Button>
      </>}
    </Sheet>
  );
}

export default function TrainingCard({ plan }: { plan: DayPlan }) {
  const { daily, today, state } = useApp();
  const [short, setShort] = useState(false);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [swaps, setSwaps] = useState(() => readSwaps(today));
  // Joint-care work is kept; the rest is trimmed to the first few lifts.
  const exercises = short ? [...plan.exercises.filter((e) => e.prehab).slice(0, 2), ...plan.exercises.filter((e) => !e.prehab).slice(0, 2)] : plan.exercises;
  const moves: Move[] = exercises.map((e) => ({ ...e, shown: swaps[e.name] ?? e.swappedFor ?? e.name }));
  const yesterdayHigh = daily.find((d) => d.date === addDays(today, -1))?.intensity === 'H';
  const left = moves.findIndex((m) => !skipped(m.shown) && doneSets(daily, today, m.shown) < (m.plannedSets || 1));
  const started = moves.some((m) => doneSets(daily, today, m.shown) > 0);
  const muscles = [...moves.reduce((all, m) => { const k = demoFor(m.shown)?.muscle; return k ? all.set(k, (all.get(k) ?? 0) + m.plannedSets) : all; }, new Map<string, number>())];
  const more = moves.length - SHOWN;

  const swap = (planned: string, name: string | null) => {
    const map = { ...swaps };
    if (name) map[planned] = name; else delete map[planned];
    localStorage.setItem(swapKey(), JSON.stringify({ date: today, map }));
    setSwaps(map);
  };

  return (
    <Card title="Training" info="training">
      <p className="text-lg font-black">{plan.session.title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {[short ? '20 min' : moves.length > 0 && `about ${sessionMinutes(moves.reduce((n, m) => n + m.plannedSets, 0), plan.cardio)} min`, moves.length > 0 && `${moves.length} exercise${moves.length === 1 ? '' : 's'}`, `${LOAD[plan.intensity]} effort`].filter(Boolean).map((c) => <span key={String(c)} className="rounded-full bg-raised px-3 py-1 text-sm font-semibold">{c}</span>)}
      </div>
      {yesterdayHigh && plan.slot.intensity === 'H' && <div className="mt-2"><Banner tone="warn" title="Two High days back-to-back"><p>Hard sessions need 48 h between them. Today has been eased.</p></Banner></div>}
      {!moves.length && <p className="mt-3 text-sm text-muted">{plan.session.summary}</p>}
      {moves.length > 0 && <ul className="mt-3 divide-y divide-line">{(open ? moves : moves.slice(0, SHOWN)).map((m, i) => <Row key={m.name} move={m} onOpen={() => setAt(i)} />)}</ul>}
      {!open && more > 0 && <p className="py-1 text-center text-sm text-muted">and {more} more</p>}
      {plan.cardio && !short && moves.length > 0 && (
        <div className="mt-2 rounded-xl bg-raised p-3">
          <p className="text-sm font-bold">Then {plan.cardio} minutes of steady cardio</p>
          <p className="text-xs text-muted">Incline walk, bike or rower, easy enough to hold a conversation. Add it under Log when you have done it.</p>
        </div>
      )}
      {moves.length > 0 && <Button variant="primary" className="mt-3 w-full" onClick={() => setAt(Math.max(0, left))}>{!started ? 'Start workout' : left < 0 ? 'Review workout' : 'Continue workout'}</Button>}
      {!open && plan.dna.length > 0 && <p className="mt-2 text-center text-xs font-semibold text-volt">{plan.dna.length === 1 ? '1 note' : `${plan.dna.length} notes`} from your DNA report</p>}
      {open && <div id="training-detail" className="mt-3 border-t border-line py-3">
        {muscles.length > 0 && <div className="mb-3 flex flex-wrap gap-2">{muscles.map(([m, n]) => <span key={m} className="rounded-xl bg-raised px-3 py-2 text-sm"><span className="block font-bold">{m}</span><span className="block text-xs text-muted">{n} sets</span></span>)}</div>}
        {moves.length > 0 && <p className="mb-3 text-sm text-muted">{plan.session.summary}{plan.session.summary.includes('RIR') && <span className="ml-4 inline-block align-middle"><InfoButton topic="rir" /></span>}</p>}
        <TrainingAdvice />
        {plan.slot.session !== 'rest' && <div className="mt-2"><Chip on={short} onClick={() => setShort(!short)}>Only 20 minutes?</Chip></div>}
        {short && <p className="mt-2 text-sm">{plan.exercises.length ? 'Short version: warm up for three minutes, do these, stop at 20.' : 'Do the first 20 minutes at an easy, steady effort. That counts.'}</p>}
        {plan.notes.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        {plan.dna.length > 0 && (
          <div className="mt-3 rounded-xl bg-raised p-3">
            <h3 className="text-xs font-bold text-volt">From your DNA report</h3>
            <ul className="mt-1 space-y-2 text-sm">
              {plan.dna.map((e) => <li key={e.text}>{e.text}<span className="block text-xs text-muted">{e.from}</span></li>)}
            </ul>
          </div>
        )}
        <p className="mt-3 text-sm"><a href="#log" className="link">Log something else, or tell the app what is sore</a></p>
      </div>}
      <div className="mt-2 -mb-3"><Expander open={open} onToggle={() => setOpen(!open)} controls="training-detail" label="today’s session" /></div>
      {at !== null && moves[at] && (
        <Player move={moves[at]} index={at} count={moves.length} options={alternatives(moves[at], moves, soreOf(state))}
          onSwap={(name) => swap(moves[at].name, name)} onNext={() => setAt(at + 1 < moves.length ? at + 1 : null)} onClose={() => setAt(null)} />
      )}
    </Card>
  );
}
