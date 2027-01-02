import { useEffect, useRef, useState } from 'react';
import { useApp, useNow } from '../data';
import { db, saveDaily } from '../db';
import { dayPlan } from '../engine/plan';
import { guard } from '../engine/targets';
import { bestKg, describe, filled, history, lastTime, matches, performed, suggest, tidy, workoutTotals } from '../engine/workout';
import { hollow, newWorkouts, relabel, unnamed, type Imported } from '../engine/watch';
import { WORKOUT_NAME } from '../lib/autoSync';
import { fmtDate, addDays } from '../engine/dates';
import { downloaded, getLibrary, library } from '../lib/exerciseLibrary';
import { Sheet } from './Info';
import TrainingAdvice from './TrainingAdvice';
import GoogleHealth from './GoogleHealth';
import { Button, Card, Chip, Field, Modal, Segmented, num, str } from './ui';
import type { WorkoutExercise, WorkoutSet } from '../types';

type Kind = WorkoutExercise['kind'];
const blankSets = (n: number): WorkoutSet[] => Array.from({ length: n }, () => ({}));

/** A new entry. Last time's set count and rest come with it; the figures wait to be ticked. */
function fresh(name: string, kind: Kind, before?: WorkoutExercise): WorkoutExercise {
  const base = { id: crypto.randomUUID(), name: name.trim(), kind: before?.kind ?? kind };
  return base.kind === 'strength' ? { ...base, sets: blankSets(before?.sets?.filter(filled).length || 3), rest: before?.rest ?? 90 } : base;
}

/** A small figure box that keeps what is being typed, such as "22.", while saving the number. */
export function Figure({ label, value, placeholder, onChange }: { label: string; value?: number; placeholder?: string; onChange: (n: number | undefined) => void }) {
  const [text, setText] = useState(str(value));
  useEffect(() => { setText((t) => (num(t) === value ? t : str(value))); }, [value]);
  return (
    <input aria-label={label} inputMode="decimal" value={text} placeholder={placeholder ?? '–'} className="!min-h-11 !px-1 text-center tabular-nums"
      onChange={(e) => { const t = e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''); setText(t); onChange(num(t)); }} />
  );
}

export function RestBar({ until, onAdd, onEnd }: { until: number; onAdd: () => void; onEnd: () => void }) {
  const left = Math.max(0, Math.ceil((until - useNow(250).getTime()) / 1000));
  useEffect(() => { if (left === 0) navigator.vibrate?.(300); }, [left]);
  return (
    <div role="timer" className="sticky bottom-0 z-10 flex items-center gap-2 rounded-2xl border-2 border-volt bg-surface p-2 shadow-lg shadow-black/40">
      <p className="flex-1 pl-2 text-lg font-black tabular-nums">{left ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Go!'}</p>
      {left > 0 && <Button onClick={onAdd}>+15 s</Button>}
      <Button variant="primary" onClick={onEnd}>{left ? 'Skip' : 'Done'}</Button>
    </div>
  );
}

/** What is being entered, before it is saved. `from` is the day it is already saved on, when editing. */
interface Draft { date: string; from?: string; entry: WorkoutExercise }
/** Kept until saved or cancelled, so closing the sheet or the app loses nothing. Demo data keeps its own. */
const DRAFT_CHANGED = 'athlete-os:draft';
const draftKey = () => `athlete-os:workout-draft:${db.name}`;
const readDraft = (): Draft | null => {
  try { return JSON.parse(localStorage.getItem(draftKey()) ?? 'null'); } catch { return null; }
};
const keepDraft = (d: Draft | null) => (d ? localStorage.setItem(draftKey(), JSON.stringify(d)) : localStorage.removeItem(draftKey()));

const shortDay = (d: string) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
const dayName = (d: string, today: string) => (d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : shortDay(d));

/** One activity, filled in and then saved. Nothing is recorded until Save is pressed. */
function EntryForm({ start, onSave, onCancel, onClose, onDelete }: { start: Draft; onSave: (d: Draft) => void; onCancel: () => void; onClose: () => void; onDelete: () => void }) {
  const { daily, today } = useApp();
  const [draft, setDraft] = useState(start);
  const [rest, setRest] = useState<number | null>(null);
  const { entry, date } = draft;
  const change = (patch: Partial<Draft>) => setDraft((d) => { const next = { ...d, ...patch }; keepDraft(next); return next; });
  const edit = (fn: (e: WorkoutExercise) => WorkoutExercise) => setDraft((d) => { const next = { ...d, entry: fn(d.entry) }; keepDraft(next); return next; });
  const set = (patch: Partial<WorkoutExercise>) => edit((e) => JSON.parse(JSON.stringify({ ...e, ...patch })));

  const before = lastTime(entry.name, daily, date)?.entry.sets?.filter(filled) ?? [];
  const sets = entry.sets ?? [];
  const setAt = (i: number, patch: WorkoutSet) => edit((e) => ({ ...e, sets: (e.sets ?? []).map((s, n) => (n === i ? JSON.parse(JSON.stringify({ ...s, ...patch })) : s)) }));
  const tick = (i: number) => {
    const s = sets[i];
    if (s.done) return setAt(i, { done: false });
    // An empty box takes last time's figure, or the set above.
    const from = before[i] ?? sets[i - 1] ?? before[before.length - 1];
    setAt(i, { reps: s.reps ?? from?.reps, kg: s.kg ?? from?.kg, done: true });
    if (entry.rest) setRest(Date.now() + entry.rest * 1000);
  };

  const total = entry.minutes == null ? undefined : Math.round(entry.minutes);
  const hours = total == null || total < 60 ? undefined : Math.floor(total / 60);
  const mins = total == null ? undefined : total % 60;
  const setTime = (h?: number, m?: number) => set({ minutes: h == null && m == null ? undefined : (h ?? 0) * 60 + (m ?? 0) });

  const figure = (k: 'distanceKm' | 'level' | 'kcal', label: string) => (
    <label className="block text-xs font-semibold text-muted">{label}<Figure label={label} value={entry[k]} onChange={(n) => set({ [k]: n })} /></label>
  );
  const duration = (
    <fieldset>
      <legend className="mb-1 text-xs font-semibold text-muted">Duration</legend>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-2"><Figure label="Hours" value={hours} onChange={(h) => setTime(h, mins)} /><span className="text-muted">hr</span></label>
        <label className="flex items-center gap-2"><Figure label="Minutes" value={mins} onChange={(m) => setTime(hours, m)} /><span className="text-muted">min</span></label>
      </div>
    </fieldset>
  );
  const ready = performed(entry) && !!date;

  return (
    <Sheet title={entry.name} onClose={onClose} actions={<><Button onClick={onCancel}>Cancel</Button><Button variant="primary" className="flex-1" disabled={!ready} onClick={() => onSave(draft)}>{draft.from ? 'Save changes' : 'Save'}</Button></>}>
      <div>
        <Field label="Date"><input type="date" value={date} max={today} onChange={(e) => e.target.value && change({ date: e.target.value })} /></Field>
        <div className="mt-2 flex gap-2">
          {[today, addDays(today, -1)].map((d) => <Chip key={d} on={date === d} onClick={() => change({ date: d })}>{dayName(d, today)}</Chip>)}
        </div>
      </div>
      {entry.kind === 'strength' ? (
        <>
          <div>
            <div aria-hidden className="grid grid-cols-[1.5rem_1fr_4rem_3.5rem_2.75rem] items-center gap-1.5 text-center text-[0.6875rem] font-bold text-muted uppercase">
              <span>Set</span><span>Previous</span><span>kg</span><span>Reps</span><span>Done</span>
            </div>
            {sets.map((s, i) => (
              <div key={`${entry.id}-${i}`} className={`mt-1 grid grid-cols-[1.5rem_1fr_4rem_3.5rem_2.75rem] items-center gap-1.5 rounded-xl ${s.done ? 'bg-volt/15' : ''}`}>
                <span className="text-center text-sm font-black">{i + 1}</span>
                <span className="text-center text-xs text-muted tabular-nums">{before[i] ? `${before[i].kg ? `${before[i].kg} kg × ` : ''}${before[i].reps ?? '?'}` : '–'}</span>
                <Figure label={`Set ${i + 1} weight in kg`} value={s.kg} placeholder={str(before[i]?.kg) || undefined} onChange={(kg) => setAt(i, { kg })} />
                <Figure label={`Set ${i + 1} reps`} value={s.reps} placeholder={str(before[i]?.reps) || undefined} onChange={(reps) => setAt(i, { reps })} />
                <button type="button" aria-label={`Set ${i + 1} done`} aria-pressed={!!s.done} onClick={() => tick(i)} className={`h-11 rounded-xl border text-lg font-black ${s.done ? 'border-volt bg-volt text-on-volt' : 'border-line bg-raised text-muted'}`}>✓</button>
              </div>
            ))}
            <div className="mt-2 flex gap-2">
              <Button className="flex-1" onClick={() => edit((e) => ({ ...e, sets: [...(e.sets ?? []), {}] }))}>Add set</Button>
              <Button disabled={sets.length < 2} onClick={() => edit((e) => ({ ...e, sets: (e.sets ?? []).slice(0, -1) }))}>Remove set</Button>
            </div>
            <label className="mt-2 flex items-center justify-end gap-2 text-xs font-semibold text-muted">
              Rest timer
              <select className="!min-h-9 !w-auto" value={entry.rest ?? 0} onChange={(ev) => set({ rest: Number(ev.target.value) || undefined })}>
                {[...new Set([0, 45, 60, 90, 120, 180, 240, entry.rest ?? 0])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n ? `${n} s` : 'Off'}</option>)}
              </select>
            </label>
          </div>
          <p className="border-t border-line pt-3 text-xs font-bold text-muted uppercase">Optional</p>
          {duration}
          {figure('kcal', 'Calories (kcal)')}
        </>
      ) : (
        <>
          {duration}
          <div>
            {figure('kcal', 'Calories (kcal)')}
            <p className="mt-1 text-xs text-muted">Leave calories empty and APEX estimates them from the duration.</p>
          </div>
          <p className="border-t border-line pt-3 text-xs font-bold text-muted uppercase">Optional</p>
          <div className="grid grid-cols-2 gap-2">{figure('distanceKm', 'Distance (km)')}{figure('level', 'Level')}</div>
        </>
      )}
      {!ready && <p className="text-xs font-semibold text-warn">{entry.kind === 'strength' ? 'Fill in at least one set to save.' : 'Add a duration or calories to save.'}</p>}
      {draft.from && <button type="button" className="min-h-11 w-full text-sm font-bold text-critical" onClick={onDelete}>Delete activity</button>}
      {rest != null && <RestBar until={rest} onAdd={() => setRest(rest + 15_000)} onEnd={() => setRest(null)} />}
    </Sheet>
  );
}

const COMMON = ['Walking', 'Running', 'Outdoor cycling', 'Padel', 'Swimming', 'Stair climber'];

/** First step: what did you do? Today's plan and your own come first, and any name can be added. */
function Picker({ planned, onPick, onClose }: { planned: { name: string; sets?: number }[]; onPick: (name: string, kind: Kind, sets?: number) => void; onClose: () => void }) {
  const { daily } = useApp();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('cardio');
  const [extra, setExtra] = useState(() => downloaded().length);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const all = library();
  const found = suggest(q, daily, all, 12);
  const exact = found.some((m) => matches(m.name, q));
  const common = all.filter((e) => COMMON.includes(e.name) && !found.some((m) => matches(m.name, e.name)));
  const kindOf = (name: string) => suggest(name, daily, all)[0]?.kind ?? 'strength';
  const fetchLibrary = async () => {
    setBusy(true);
    setNote('');
    try {
      const n = await getLibrary();
      setExtra(n);
      setNote(`${n} exercises added to the suggestions.`);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const group = (title: string, items: { name: string; kind: Kind; sets?: number }[]) => items.length > 0 && (
    <div>
      {title && <p className="mb-1 text-xs font-bold text-muted uppercase">{title}</p>}
      <ul aria-label={title || 'Matching exercises'} className="divide-y divide-line rounded-xl border border-line bg-raised">
        {items.map((m) => <li key={m.name}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left" onClick={() => onPick(m.name, m.kind, m.sets)}><span className="font-semibold">{m.name}</span><span className="flex-none text-xs text-muted">{m.kind === 'cardio' ? 'Cardio' : 'Weights'} ›</span></button></li>)}
      </ul>
    </div>
  );
  return (
    <Sheet title="Choose activity" onClose={onClose}>
      <Field label="Search, or type any name"><input value={q} autoComplete="off" placeholder="e.g. padel, leg press" onChange={(e) => setQ(e.target.value)} /></Field>
      {q.trim() ? group('', found) : (
        <>
          {group('Recent', found.slice(0, 6))}
          {group('From the plan', planned.map((p) => ({ ...p, kind: kindOf(p.name) })))}
          {group('Common', common)}
        </>
      )}
      {q.trim() && !exact && (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <Segmented label="Type" options={[{ value: 'cardio', label: 'Cardio' }, { value: 'strength', label: 'Weights' }]} value={kind} onChange={setKind} />
          <Button variant="primary" className="w-full" onClick={() => onPick(q.trim(), kind)}>Use “{q.trim()}”</Button>
        </div>
      )}
      {!extra && <Button className="w-full" disabled={busy} onClick={fetchLibrary}>{busy ? 'Working…' : 'Get the full exercise library (800+)'}</Button>}
      {note && <p role="status" className="text-xs font-semibold text-warn">{note}</p>}
    </Sheet>
  );
}

/** A saved activity: one line to read, tap to change or delete. */
function Row({ entry, showKcal, onOpen }: { entry: WorkoutExercise; showKcal: boolean; onOpen: () => void }) {
  const figures = describe(showKcal ? entry : { ...entry, kcal: undefined });
  return (
    <li>
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left" onClick={onOpen}>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{entry.name}</span>
          <span className={`block text-xs ${performed(entry) ? 'text-muted' : 'font-semibold text-warn'}`}>{performed(entry) ? figures || 'Recorded' : 'Nothing filled in. Tap to add it.'}</span>
        </span>
        <span aria-hidden className="text-lg text-muted">›</span>
      </button>
    </li>
  );
}

/** Everything ever recorded, newest first. */
function History({ showKcal, onOpen }: { showKcal: boolean; onOpen: (date: string, entry: WorkoutExercise) => void }) {
  const { daily } = useApp();
  const [find, setFind] = useState('');
  const [shown, setShown] = useState(10);
  const days = history(daily, find);
  return (
    <div className="mt-3 space-y-2">
      <Field label="Find an exercise"><input value={find} placeholder="e.g. squat" onChange={(e) => setFind(e.target.value)} /></Field>
      <p className="text-xs text-muted">{days.length ? `${days.length} day${days.length === 1 ? '' : 's'} recorded, kept on this device.` : find ? 'Nothing by that name yet.' : 'Your workouts will appear here once you save one.'}</p>
      {days.slice(0, shown).map((d) => {
        const t = workoutTotals(d.list);
        return (
          <details key={d.date} open={!!find} className="rounded-2xl border border-line bg-raised">
            <summary className="min-h-12 cursor-pointer content-center px-3 py-2">
              <span className="font-bold">{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span className="block text-xs text-muted">{[`${d.list.length} exercise${d.list.length === 1 ? '' : 's'}`, t.sets && `${t.sets} set${t.sets === 1 ? '' : 's'}`, t.volumeKg && `${t.volumeKg.toLocaleString('en-GB')} kg`, t.minutes && `${t.minutes} min`].filter(Boolean).join(' · ')}</span>
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {d.list.map((e) => <Row key={e.id} entry={e} showKcal={showKcal} onOpen={() => onOpen(d.date, e)} />)}
            </ul>
          </details>
        );
      })}
      {days.length > shown && <Button className="w-full" onClick={() => setShown(shown + 20)}>Show older</Button>}
    </div>
  );
}

/** Choose which watch workouts to bring in, each onto its own day. */

export function ImportSheet({ found, note, onClose, onDone }: { found: Imported[]; note?: string; onClose: () => void; onDone: (message: string, dates?: string[]) => void }) {
  const { daily, today } = useApp();
  const skipped = found.filter((w) => w.date >= addDays(today, -90) && hollow(w.entry)).length;
  const recent = newWorkouts(found, daily, today);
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
      {note && <p className="font-semibold">{note}</p>}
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

export default function WorkoutTracker({ date, onDate }: { date: string; onDate: (date: string) => void }) {
  const { daily, state, protocol, today } = useApp();
  const list = daily.find((d) => d.date === date)?.workout ?? [];
  const rested = !list.length && !!daily.find((d) => d.date === date)?.rested;
  const [view, setView] = useState<'day' | 'history'>('day');
  const [picking, setPicking] = useState(false);
  const [form, setForm] = useState<Draft | null>(null);
  const [unsaved, setUnsaved] = useState(readDraft);
  const [removing, setRemoving] = useState<Draft | null>(null);
  const [found, setFound] = useState<Imported[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [slept, setSlept] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const planned = dayPlan(date, { state, protocol, today }).exercises.filter((e) => e.plannedSets).map((e) => ({ name: e.swappedFor ?? e.name, sets: e.plannedSets })).filter((p, i, all) => !list.some((x) => matches(x.name, p.name)) && all.findIndex((x) => matches(x.name, p.name)) === i);
  const t = workoutTotals(list);
  const showKcal = !state.profile || !guard(state.profile).hideNumbers;
  const totals = [`${list.length} activit${list.length === 1 ? 'y' : 'ies'}`, t.minutes && `${t.minutes} min`, t.sets && `${t.sets} set${t.sets === 1 ? '' : 's'}`, t.volumeKg && `${t.volumeKg.toLocaleString('en-GB')} kg`, showKcal && t.kcal && `${t.kcal.toLocaleString('en-GB')} kcal`].filter(Boolean).join(' · ');

  const open = (d: Draft) => { setMessage(''); setForm(d); };
  const openSaved = (from: string, entry: WorkoutExercise) => open({ date: from, from, entry });
  const pick = (name: string, kind: Kind, sets?: number) => {
    const entry = fresh(name, kind, lastTime(name, daily, date)?.entry);
    if (sets && entry.sets) entry.sets = blankSets(sets);
    setPicking(false);
    open({ date, entry });
  };
  // The tracker can be on screen twice (Log, and the quick-log sheet over it), so both are told.
  const closeForm = () => { setForm(null); dispatchEvent(new Event(DRAFT_CHANGED)); };
  useEffect(() => {
    const again = () => setUnsaved(readDraft());
    addEventListener(DRAFT_CHANGED, again);
    return () => removeEventListener(DRAFT_CHANGED, again);
  }, []);
  const discard = () => { keepDraft(null); closeForm(); };

  /** Writes one activity to its day, taking it off the old day if it was moved. */
  const write = async (d: Draft, remove = false) => {
    try {
      await db.transaction('rw', db.daily, async () => {
        for (const day of new Set([d.from ?? d.date, d.date])) {
          const stored = (await db.daily.get(day))?.workout ?? [];
          const there = stored.findIndex((x) => x.id === d.entry.id);
          const next = stored.filter((x) => x.id !== d.entry.id);
          if (!remove && day === d.date) next.splice(there < 0 ? next.length : there, 0, tidy(d.entry));
          await saveDaily(day, { workout: next.length ? next : undefined });
        }
      });
      discard();
      setRemoving(null);
      setMessage(remove ? `${d.entry.name} deleted.` : `${d.entry.name} saved to ${shortDay(d.date)}.`);
      if (!remove && view === 'day') onDate(d.date);
    } catch (e) {
      setMessage(`Not saved: ${(e as Error).message}`);
    }
  };
  const read = async (files: File[]) => {
    setBusy(true);
    setMessage('');
    setSlept('');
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

  return (
    <Card title="Workout tracker" info="workout">
      <Segmented label="Workout view" options={[{ value: 'day', label: dayName(date, today) }, { value: 'history', label: 'History' }]} value={view} onChange={setView} />
      {unsaved && !form && (
        <div className="mt-3 rounded-2xl border-2 border-warn p-3">
          <p className="text-sm font-bold">{unsaved.entry.name} isn’t saved yet</p>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" className="flex-1" onClick={() => open(unsaved)}>Continue</Button>
            <Button onClick={discard}>Discard</Button>
          </div>
        </div>
      )}
      {view === 'history' ? <History showKcal={showKcal} onOpen={openSaved} /> : (
        <>
          {date === today && <div className="mt-3"><TrainingAdvice compact /></div>}
          {list.length > 0 ? (
            <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-raised">
              <p className="border-b border-line px-3 py-2 text-xs font-semibold text-muted">{totals}</p>
              <ul aria-label={`Activities on ${shortDay(date)}`} className="divide-y divide-line">
                {list.map((e) => <Row key={e.id} entry={e} showKcal={showKcal} onOpen={() => openSaved(date, e)} />)}
              </ul>
            </div>
          ) : <p className="mt-3 text-sm text-muted">Nothing logged for {date === today ? 'today' : shortDay(date)} yet.</p>}
          <Button variant="primary" className="mt-3 w-full" onClick={() => setPicking(true)}>Log activity</Button>
          {!list.length && (rested ? (
            <p role="status" className="flex min-h-11 items-center justify-center gap-3 text-sm"><span className="font-semibold">✓ Marked as a rest day</span><button type="button" className="min-h-11 link" onClick={() => void saveDaily(date, { rested: undefined })}>Undo</button></p>
          ) : <button type="button" className="min-h-11 w-full text-sm font-semibold text-muted" onClick={() => void saveDaily(date, { rested: true })}>Skip / Rest day</button>)}
          <div className="mt-3 grid gap-1 border-t border-line pt-3">
            <Button data-find="health-sync" onClick={() => setSyncing(true)}>Sync Google Health data</Button>
            <button type="button" className="min-h-11 text-sm font-semibold text-muted" disabled={busy} onClick={() => file.current!.click()}>{busy ? 'Working…' : 'Import a file instead'}</button>
          </div>
        </>
      )}
      <input ref={file} type="file" multiple hidden onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void read(files); }} />
      {message && <p role="status" className="mt-2 text-sm font-semibold text-warn">{message}</p>}
      {slept && <p role="status" className="mt-2 text-sm font-semibold">{slept}</p>}
      {picking && <Picker planned={planned} onClose={() => setPicking(false)} onPick={pick} />}
      {form && <EntryForm start={form} onSave={(d) => void write(d)} onCancel={discard} onClose={closeForm} onDelete={() => setRemoving(form)} />}
      {syncing && <GoogleHealth onClose={() => setSyncing(false)} onFound={(list, sleep) => { setSyncing(false); setSlept(sleep); setFound(list); }} />}
      {found && <ImportSheet found={found} note={slept} onClose={() => setFound(null)} onDone={(m, dates) => { setFound(null); setMessage(m); if (dates?.some((d) => d !== date)) setView('history'); }} />}
      {removing && (
        <Modal title="Are you sure you want to remove this?" actions={<><Button variant="primary" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={() => void write(removing, true)}>Remove</Button></>}>
          <p><strong>{removing.entry.name}</strong> will be taken off your record for {fmtDate(removing.from!)}.</p>
        </Modal>
      )}
    </Card>
  );
}
