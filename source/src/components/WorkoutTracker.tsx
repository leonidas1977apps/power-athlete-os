import { useEffect, useRef, useState } from 'react';
import { useApp, useNow } from '../data';
import { db, saveDaily } from '../db';
import { dayPlan } from '../engine/plan';
import { guard } from '../engine/targets';
import { bestKg, describe, filled, history, lastTime, matches, performed, suggest, workoutTotals } from '../engine/workout';
import { hollow, relabel, unnamed, type Imported } from '../engine/watch';
import { fmtDate, addDays } from '../engine/dates';
import { downloaded, getLibrary, library } from '../lib/exerciseLibrary';
import { Sheet } from './Info';
import Icon from './Icons';
import TrainingAdvice from './TrainingAdvice';
import GoogleHealth from './GoogleHealth';
import { Button, Card, Field, Modal, Segmented, num, str } from './ui';
import type { WorkoutExercise, WorkoutSet } from '../types';

type Kind = WorkoutExercise['kind'];
/** Changes are made to what is stored, so two quick taps never overwrite each other. */
type Change = (list: WorkoutExercise[]) => WorkoutExercise[];

const blankSets = (n: number): WorkoutSet[] => Array.from({ length: n }, () => ({}));

/** A new entry. Last time's set count and rest come with it; the figures wait to be ticked. */
function fresh(name: string, kind: Kind, before?: WorkoutExercise): WorkoutExercise {
  const base = { id: crypto.randomUUID(), name: name.trim(), kind: before?.kind ?? kind };
  return base.kind === 'strength' ? { ...base, sets: blankSets(before?.sets?.filter(filled).length || 3), rest: before?.rest ?? 90 } : base;
}

/** A small figure box that keeps what is being typed, such as "22.", while saving the number. */
function Figure({ label, value, placeholder, onChange }: { label: string; value?: number; placeholder?: string; onChange: (n: number | undefined) => void }) {
  const [text, setText] = useState(str(value));
  useEffect(() => { setText((t) => (num(t) === value ? t : str(value))); }, [value]);
  return (
    <input aria-label={label} inputMode="decimal" value={text} placeholder={placeholder ?? '–'} className="!min-h-11 !px-1 text-center tabular-nums"
      onChange={(e) => { const t = e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''); setText(t); onChange(num(t)); }} />
  );
}

function RestBar({ until, onAdd, onEnd }: { until: number; onAdd: () => void; onEnd: () => void }) {
  const left = Math.max(0, Math.ceil((until - useNow(250).getTime()) / 1000));
  useEffect(() => { if (left === 0) navigator.vibrate?.(300); }, [left]);
  return (
    <div role="timer" className="sticky bottom-2 z-10 mt-3 flex items-center gap-2 rounded-2xl border-2 border-volt bg-surface p-2 shadow-lg shadow-black/40">
      <p className="flex-1 pl-2 text-lg font-black tabular-nums">{left ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Go!'}</p>
      {left > 0 && <Button onClick={onAdd}>+15 s</Button>}
      <Button variant="primary" onClick={onEnd}>{left ? 'Skip' : 'Done'}</Button>
    </div>
  );
}

function Exercise({ date, entry, edit, onRest, onRemove }: { date: string; entry: WorkoutExercise; edit: (fn: (e: WorkoutExercise) => WorkoutExercise) => void; onRest: (seconds: number) => void; onRemove: () => void }) {
  const { daily, state, today } = useApp();
  const showKcal = !state.profile || !guard(state.profile).hideNumbers;
  const last = lastTime(entry.name, daily, date);
  // The card's own day comes first, so an earlier date is never mistaken for it.
  const day = `${date === today ? 'Today, ' : ''}${fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}`;
  const lastFigures = last && entry.kind === 'cardio' ? describe(showKcal ? last.entry : { ...last.entry, kcal: undefined }) : '';
  const before = last?.entry.sets?.filter(filled) ?? [];
  const best = bestKg(daily, entry.name);
  const sets = entry.sets ?? [];
  const setAt = (i: number, patch: WorkoutSet) => edit((e) => ({ ...e, sets: (e.sets ?? []).map((s, n) => (n === i ? JSON.parse(JSON.stringify({ ...s, ...patch })) : s)) }));
  const tick = (i: number) => {
    const s = sets[i];
    if (s.done) return edit((e) => ({ ...e, sets: (e.sets ?? []).map((x, n) => (n === i ? { ...x, done: false } : x)) }));
    // An empty box takes last time's figure, or the set above.
    const from = before[i] ?? sets[i - 1] ?? before[before.length - 1];
    setAt(i, { reps: s.reps ?? from?.reps, kg: s.kg ?? from?.kg, done: true });
    if (entry.rest) onRest(entry.rest);
  };
  const figure = (k: 'minutes' | 'distanceKm' | 'level' | 'kcal', label: string) => (
    <label className="block text-xs font-semibold text-muted">{label}<Figure label={`${entry.name}: ${label}`} value={entry[k]} onChange={(n) => edit((e) => ({ ...e, [k]: n }))} /></label>
  );
  return (
    <li className="rounded-2xl border border-line bg-raised p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{entry.name}</h3>
          <p className="text-xs font-semibold">{day}</p>
          <p className="text-xs text-muted">{[last ? `Last time was ${fmtDate(last.date, { day: 'numeric', month: 'short' })}${lastFigures && `: ${lastFigures}`}` : 'First time', best > 0 && `Best ${best} kg`].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" aria-label={`Remove ${entry.name}`} className="-mt-1 -mr-1 flex h-11 w-11 flex-none items-center justify-center text-muted" onClick={onRemove}><Icon name="trash" className="h-5 w-5" /></button>
      </div>
      {entry.kind === 'strength' ? (
        <>
          <div aria-hidden className="mt-2 grid grid-cols-[1.75rem_1fr_4rem_3.5rem_2.75rem] items-center gap-1.5 text-center text-[0.6875rem] font-bold text-muted uppercase">
            <span>Set</span><span>Previous</span><span>kg</span><span>Reps</span><span>Done</span>
          </div>
          {sets.map((s, i) => (
            <div key={`${entry.id}-${i}`} className={`mt-1 grid grid-cols-[1.75rem_1fr_4rem_3.5rem_2.75rem] items-center gap-1.5 rounded-xl ${s.done ? 'bg-volt/15' : ''}`}>
              <span className="text-center text-sm font-black">{i + 1}</span>
              <span className="text-center text-xs text-muted tabular-nums">{before[i] ? `${before[i].kg ? `${before[i].kg} kg × ` : ''}${before[i].reps ?? '?'}` : '–'}</span>
              <Figure label={`${entry.name} set ${i + 1} weight in kg`} value={s.kg} placeholder={str(before[i]?.kg) || undefined} onChange={(kg) => setAt(i, { kg })} />
              <Figure label={`${entry.name} set ${i + 1} reps`} value={s.reps} placeholder={str(before[i]?.reps) || undefined} onChange={(reps) => setAt(i, { reps })} />
              <button type="button" aria-label={`Set ${i + 1} done`} aria-pressed={!!s.done} onClick={() => tick(i)} className={`h-11 rounded-xl border text-lg font-black ${s.done ? 'border-volt bg-volt text-on-volt' : 'border-line bg-surface text-muted'}`}>✓</button>
            </div>
          ))}
          <div className="mt-2 flex gap-2">
            <Button className="flex-1" onClick={() => edit((e) => ({ ...e, sets: [...(e.sets ?? []), {}] }))}>+ Add set</Button>
            <Button disabled={sets.length < 2} onClick={() => edit((e) => ({ ...e, sets: (e.sets ?? []).slice(0, -1) }))}>Remove set</Button>
          </div>
          <label className="mt-2 flex items-center justify-end gap-2 text-xs font-semibold text-muted">
            Rest timer
            <select className="!min-h-9 !w-auto" value={entry.rest ?? 0} onChange={(ev) => edit((e) => ({ ...e, rest: Number(ev.target.value) || undefined }))}>
              {[...new Set([0, 45, 60, 90, 120, 180, 240, entry.rest ?? 0])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n ? `${n} s` : 'Off'}</option>)}
            </select>
          </label>
        </>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-4 gap-2">{figure('minutes', 'Minutes')}{figure('distanceKm', 'km')}{figure('level', 'Level')}{figure('kcal', 'kcal')}</div>
          {!performed(entry) && <p className="mt-2 text-xs font-semibold text-warn">Fill in what you did or it won’t count.{showKcal && ' Minutes are enough: APEX estimates the calories.'}</p>}
        </>
      )}
    </li>
  );
}

/** Search, tap, done. Your own exercises come first, and any name can be added. */
function Picker({ onPick, onClose }: { onPick: (name: string, kind: Kind) => void; onClose: () => void }) {
  const { daily } = useApp();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('strength');
  const found = suggest(q, daily, library(), 12);
  const exact = found.some((m) => matches(m.name, q));
  return (
    <Sheet title="Add exercise" onClose={onClose}>
      <Field label="Search, or type any name"><input value={q} autoComplete="off" placeholder="e.g. leg press" onChange={(e) => setQ(e.target.value)} /></Field>
      {!q && found.length > 0 && <p className="text-xs font-bold text-muted uppercase">Recent</p>}
      {found.length > 0 && (
        <ul aria-label="Matching exercises" className="divide-y divide-line rounded-xl border border-line bg-raised">
          {found.map((m) => <li key={m.name}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left" onClick={() => onPick(m.name, m.kind)}><span className="font-semibold">{m.name}</span><span className="text-xs text-muted">{m.kind === 'cardio' ? 'Cardio' : 'Weights'} +</span></button></li>)}
        </ul>
      )}
      {q.trim() && !exact && (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <Segmented label="Type" options={[{ value: 'strength', label: 'Weights' }, { value: 'cardio', label: 'Cardio' }]} value={kind} onChange={setKind} />
          <Button variant="primary" className="w-full" onClick={() => onPick(q, kind)}>Add “{q.trim()}”</Button>
        </div>
      )}
    </Sheet>
  );
}

/** Everything ever recorded, newest first. */
function History({ date, onRepeat }: { date: string; onRepeat: (list: WorkoutExercise[]) => void }) {
  const { daily, today } = useApp();
  const [find, setFind] = useState('');
  const [shown, setShown] = useState(10);
  const days = history(daily, find);
  return (
    <div className="mt-3 space-y-2">
      <Field label="Find an exercise"><input value={find} placeholder="e.g. squat" onChange={(e) => setFind(e.target.value)} /></Field>
      <p className="text-xs text-muted">{days.length ? `${days.length} day${days.length === 1 ? '' : 's'} recorded, kept on this device.` : find ? 'Nothing by that name yet.' : 'Your workouts will appear here once you add one.'}</p>
      {days.slice(0, shown).map((d) => {
        const t = workoutTotals(d.list);
        return (
          <details key={d.date} open={!!find} className="rounded-2xl border border-line bg-raised px-3">
            <summary className="min-h-12 cursor-pointer content-center py-2">
              <span className="font-bold">{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span className="block text-xs text-muted">{[`${d.list.length} exercise${d.list.length === 1 ? '' : 's'}`, t.sets && `${t.sets} sets`, t.volumeKg && `${t.volumeKg.toLocaleString('en-GB')} kg`, t.minutes && `${t.minutes} min`].filter(Boolean).join(' · ')}</span>
            </summary>
            <ul className="divide-y divide-line border-t border-line text-sm">
              {d.list.map((e) => <li key={e.id} className="py-2"><span className="font-semibold">{e.name}</span><span className="block text-xs text-muted">{describe(e) || 'No figures recorded'}</span></li>)}
            </ul>
            {d.date !== date && <Button className="mb-3 w-full" onClick={() => onRepeat(d.list)}>Add these to {date === today ? 'today' : fmtDate(date, { day: 'numeric', month: 'short' })}</Button>}
          </details>
        );
      })}
      {days.length > shown && <Button className="w-full" onClick={() => setShown(shown + 20)}>Show older</Button>}
    </div>
  );
}

/** Choose which watch workouts to bring in, each onto its own day. */
const WORKOUT_NAME = 'athlete-os:workout-name';

function Import({ found, onClose, onDone }: { found: Imported[]; onClose: () => void; onDone: (message: string, dates?: string[]) => void }) {
  const { daily, today } = useApp();
  const have = new Set(daily.flatMap((d) => d.workout ?? []).map((e) => e.watchId));
  const started = new Set([...have].map((id) => id?.slice(0, 16)));
  const skipped = found.filter((w) => w.date >= addDays(today, -90) && hollow(w.entry)).length;
  const recent = found.filter((w) => w.date >= addDays(today, -90) && !hollow(w.entry) && !have.has(w.entry.watchId) && !started.has(w.entry.watchId!.slice(0, 16))).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 100);
  const [off, setOff] = useState<string[]>([]);
  const chosen = recent.filter((w) => !off.includes(w.entry.watchId!));
  const [name, setName] = useState(() => localStorage.getItem(WORKOUT_NAME) ?? '');
  // Ones added earlier under the watch's word for it can be renamed too.
  // Any with sets typed in since are the person's own work, and stay.
  const leftOver = (e: WorkoutExercise) => hollow(e) && !e.sets?.some(filled);
  const [clear, setClear] = useState(true);
  const stale = daily.filter((d) => d.workout?.some(leftOver));
  const removals = clear ? stale.reduce((n, d) => n + d.workout!.filter(leftOver).length, 0) : 0;
  const keep = (e: WorkoutExercise) => !(clear && leftOver(e));
  const earlier = daily.filter((d) => d.workout?.some((e) => unnamed(e) && keep(e)));
  const renames = !!name.trim() && !/^workout$/i.test(name.trim()) ? earlier.reduce((n, d) => n + d.workout!.filter((e) => unnamed(e) && keep(e)).length, 0) : 0;
  const save = async () => {
    try {
      localStorage.setItem(WORKOUT_NAME, name.trim());
      for (const date of new Set([...chosen.map((w) => w.date), ...(renames ? earlier.map((d) => d.date) : []), ...(removals ? stale.map((d) => d.date) : [])])) {
        const stored = (await db.daily.get(date))?.workout ?? [];
        const added = chosen.filter((w) => w.date === date).map((w) => ({ ...w.entry, id: crypto.randomUUID() }));
        const next = [...stored.filter(keep), ...added].map((e) => relabel(e, name));
        await saveDaily(date, { workout: next.length ? next : undefined });
      }
      const dates = [...new Set(chosen.map((w) => w.date))].sort();
      const renamed = renames ? ` Renamed ${renames} earlier one${renames === 1 ? '' : 's'} to ${name.trim()}.` : '';
      onDone(`${chosen.length ? `Added ${chosen.length} workout${chosen.length === 1 ? '' : 's'}: ${dates.map((d) => fmtDate(d)).join(', ')}.` : ''}${renamed}${removals ? ` Removed ${removals} with no calories.` : ''}`.trim(), dates);
    } catch (e) {
      onDone(`Not saved: ${(e as Error).message}`);
    }
  };
  return (
    <Sheet title="New workouts" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!chosen.length && !renames && !removals} onClick={save}>{chosen.length || !(renames || removals) ? `Add ${chosen.length}` : 'Save changes'}</Button></>}>
      {!recent.length && <p>No new workouts from the last 90 days were found.</p>}
      {(earlier.length > 0 || recent.some((w) => unnamed(w.entry))) && (
        <Field label="Call sessions named “Workout”"><input value={name} placeholder="For example, your sport" onChange={(e) => setName(e.target.value)} /></Field>
      )}
      {skipped > 0 && <p className="text-sm text-muted">Left out {skipped} “Workout” session{skipped === 1 ? '' : 's'} with no calories.</p>}
      {stale.length > 0 && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" checked={clear} onChange={() => setClear(!clear)} />
          <span>Also remove the ones with no calories that you added earlier ({stale.reduce((n, d) => n + d.workout!.filter(leftOver).length, 0)})</span>
        </label>
      )}
      {recent.map((w) => (
        <label key={w.entry.watchId} className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={!off.includes(w.entry.watchId!)} onChange={() => setOff((o) => (o.includes(w.entry.watchId!) ? o.filter((x) => x !== w.entry.watchId) : [...o, w.entry.watchId!]))} />
          <span><span className="font-semibold">{relabel(w.entry, name).name}</span> <span className="text-muted">{fmtDate(w.date)}</span><span className="block text-xs text-muted">{describe({ ...w.entry, kind: 'cardio', id: '' })}</span></span>
        </label>
      ))}
    </Sheet>
  );
}

export default function WorkoutTracker({ date }: { date: string }) {
  const { daily, state, protocol, today } = useApp();
  const list = daily.find((d) => d.date === date)?.workout ?? [];
  const [view, setView] = useState<'day' | 'history'>('day');
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<WorkoutExercise | null>(null);
  const [rest, setRest] = useState<number | null>(null);
  const [found, setFound] = useState<Imported[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [extra, setExtra] = useState(() => downloaded().length);
  const file = useRef<HTMLInputElement>(null);
  const planned = dayPlan(date, { state, protocol, today }).exercises.filter((e) => e.plannedSets).map((e) => ({ name: e.swappedFor ?? e.name, sets: e.plannedSets })).filter((p) => !list.some((x) => matches(x.name, p.name)));
  const t = workoutTotals(list);
  const lifting = list.some((e) => e.kind === 'strength');
  const showKcal = !state.profile || !guard(state.profile).hideNumbers;

  const change = (fn: Change) => void db.transaction('rw', db.daily, async () => {
    const next = fn((await db.daily.get(date))?.workout ?? []);
    await saveDaily(date, { workout: next.length ? next : undefined });
  }).catch((e: Error) => setMessage(`Not saved: ${e.message}`));
  const before = (name: string) => lastTime(name, daily, date)?.entry;
  const add = (name: string, kind: Kind, sets?: number) => {
    const entry = fresh(name, kind, before(name));
    if (sets && entry.sets) entry.sets = blankSets(sets);
    change((l) => [...l, entry]);
  };
  const kindOf = (name: string) => suggest(name, daily, library())[0]?.kind ?? 'strength';
  const read = async (files: File[]) => {
    setBusy(true);
    setMessage('');
    try {
      const { readWatchFile } = await import('../lib/watchImport');
      const all: Imported[] = [];
      const failed: string[] = [];
      for (const one of files) {
        try {
          all.push(...await readWatchFile(one));
        } catch (e) {
          failed.push(`${one.name}: ${(e as Error).message}`);
        }
      }
      // The same workout can arrive in two files.
      if (failed.length < files.length) setFound([...new Map(all.map((w) => [w.entry.watchId, w])).values()]);
      if (failed.length) setMessage(failed.join(' '));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const fetchLibrary = async () => {
    setBusy(true);
    setMessage('');
    try {
      const n = await getLibrary();
      setExtra(n);
      setMessage(`${n} exercises added to the suggestions.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Workout tracker" info="workout">
      <Segmented label="Workout view" options={[{ value: 'day', label: date === today ? 'Today' : fmtDate(date) }, { value: 'history', label: 'History' }]} value={view} onChange={setView} />
      {view === 'history' ? <History date={date} onRepeat={(old) => { change((l) => [...l, ...old.map((e) => fresh(e.name, e.kind, e))]); setView('day'); }} /> : (
        <>
          {date === today && <div className="mt-3"><TrainingAdvice compact /></div>}
          {list.length > 0 && (
            <dl className="mt-3 grid grid-flow-col auto-cols-fr gap-2 text-center">
              {([['Exercises', list.length], ...(lifting ? [['Sets', t.sets], ['Volume kg', t.volumeKg]] as const : []), ...(t.minutes ? [['Minutes', t.minutes] as const] : []), ...(t.kcal && showKcal ? [['Kcal burned', t.kcal] as const] : [])] as const).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-raised p-2"><dt className="text-[0.6875rem] font-bold text-muted uppercase">{k}</dt><dd className="text-xl font-black tabular-nums">{v.toLocaleString('en-GB')}</dd></div>
              ))}
            </dl>
          )}
          {list.length > 0 && (
            <ul className="mt-3 space-y-2">
              {list.map((e) => <Exercise key={e.id} date={date} entry={e} edit={(fn) => change((l) => l.map((x) => (x.id === e.id ? fn(x) : x)))} onRest={(s) => setRest(Date.now() + s * 1000)} onRemove={() => setRemoving(e)} />)}
            </ul>
          )}
          {rest != null && <RestBar until={rest} onAdd={() => setRest(rest + 15_000)} onEnd={() => setRest(null)} />}
          <Button variant="primary" className="mt-3 flex w-full items-center justify-center gap-2" onClick={() => setPicking(true)}><Icon name="plus" className="h-5 w-5" />Add exercise</Button>
          {planned.length > 0 && (
            <div className="mt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted">From the plan</p>
                {planned.length > 1 && <button type="button" className="min-h-9 text-xs font-bold underline" onClick={() => change((l) => [...l, ...planned.map((p) => { const e = fresh(p.name, kindOf(p.name), before(p.name)); return e.sets ? { ...e, sets: blankSets(p.sets) } : e; })])}>Add all {planned.length}</button>}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">{planned.map((p) => <Button key={p.name} className="flex-none whitespace-nowrap" onClick={() => add(p.name, kindOf(p.name), p.sets)}>+ {p.name}</Button>)}</div>
            </div>
          )}
          <div className="mt-3 grid gap-2 border-t border-line pt-3">
            <div className="grid gap-1">
              <Button onClick={() => setSyncing(true)}>Sync Google Health data</Button>
              <button type="button" className="min-h-11 text-sm font-semibold text-muted" disabled={busy} onClick={() => file.current!.click()}>{busy ? 'Working…' : 'Import a file instead'}</button>
            </div>
            {!extra && <Button disabled={busy} onClick={fetchLibrary}>Get the full exercise library (800+)</Button>}
          </div>
        </>
      )}
      <input ref={file} type="file" multiple hidden onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void read(files); }} />
      {message && <p role="status" className="mt-2 text-sm font-semibold text-warn">{message}</p>}
      {picking && <Picker onClose={() => setPicking(false)} onPick={(name, kind) => { setPicking(false); add(name, kind); }} />}
      {syncing && <GoogleHealth onClose={() => setSyncing(false)} onFound={(list) => { setSyncing(false); setFound(list); }} />}
      {found && <Import found={found} onClose={() => setFound(null)} onDone={(m, dates) => { setFound(null); setMessage(m); if (dates?.some((d) => d !== date)) setView('history'); }} />}
      {removing && (
        <Modal title="Are you sure you want to remove this?" actions={<><Button variant="primary" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={() => { change((l) => l.filter((x) => x.id !== removing.id)); setRemoving(null); }}>Remove</Button></>}>
          <p><strong>{removing.name}</strong> will be taken off your record for {fmtDate(date)}.</p>
        </Modal>
      )}
    </Card>
  );
}
