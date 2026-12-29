import { useEffect, useRef, useState } from 'react';
import { useApp, useNow } from '../data';
import { db, saveDaily } from '../db';
import { dayPlan } from '../engine/plan';
import { describe, lastTime, suggest, workoutTotals } from '../engine/workout';
import type { Imported } from '../engine/watch';
import { fmtDate, addDays } from '../engine/dates';
import { downloaded, getLibrary, library } from '../lib/exerciseLibrary';
import { Sheet } from './Info';
import Icon from './Icons';
import { Button, Card, Field, Modal, NumberInput, Segmented, num, str } from './ui';
import type { WorkoutExercise } from '../types';

type SetRow = { reps: string; kg: string };
const BLANK = { name: '', kind: 'strength' as WorkoutExercise['kind'], sets: [{ reps: '', kg: '' }] as SetRow[], rest: '90', minutes: '', distanceKm: '', level: '', kcal: '' };

/** Counts a rest period down from when it was started. */
function RestTimer({ seconds }: { seconds: number }) {
  const [end, setEnd] = useState<number | null>(null);
  const now = useNow(250);
  const left = end == null ? 0 : Math.max(0, Math.ceil((end - Math.max(now.getTime(), end - seconds * 1000)) / 1000));
  useEffect(() => { if (end != null && left === 0) navigator.vibrate?.(300); }, [end, left]);
  return (
    <button type="button" onClick={() => setEnd(end == null || left === 0 ? Date.now() + seconds * 1000 : null)} className="min-h-9 rounded-full border border-line px-3 text-xs font-bold tabular-nums" aria-live="polite">
      {end == null ? `Rest ${seconds} s` : left ? `${left} s left` : 'Go! Tap to rest again'}
    </button>
  );
}

/** Add or change one exercise. The name is free text, with matches offered as you type. */
function Editor({ date, initial, onSave, onClose }: { date: string; initial: WorkoutExercise | { name: string } | null; onSave: (e: WorkoutExercise) => void; onClose: () => void }) {
  const { daily } = useApp();
  const existing = initial && 'id' in initial ? initial : null;
  const fill = (e: WorkoutExercise) => ({
    name: e.name, kind: e.kind, sets: e.sets?.length ? e.sets.map((s) => ({ reps: str(s.reps), kg: str(s.kg) })) : BLANK.sets,
    rest: str(e.rest ?? 90), minutes: str(e.minutes), distanceKm: str(e.distanceKm), level: str(e.level), kcal: str(e.kcal),
  });
  const [f, setF] = useState(() => {
    if (existing) return fill(existing);
    if (!initial) return BLANK;
    const before = lastTime(initial.name, daily, date)?.entry;
    return before ? fill({ ...before, name: initial.name }) : { ...BLANK, name: initial.name, kind: suggest(initial.name, daily, library())[0]?.kind ?? 'strength' };
  });
  const [picked, setPicked] = useState(!!initial);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const matches = picked ? [] : suggest(f.name, daily, library());
  const last = picked ? lastTime(f.name, daily, date) : undefined;
  const choose = (name: string, kind: WorkoutExercise['kind']) => {
    const before = lastTime(name, daily, date)?.entry;
    // Start from last time's figures, ready to adjust.
    setF(before ? { ...fill(before), name } : { ...f, name, kind });
    setPicked(true);
  };
  const save = () => {
    const base = { id: existing?.id ?? crypto.randomUUID(), name: f.name.trim(), kind: f.kind, watchId: existing?.watchId };
    onSave(JSON.parse(JSON.stringify(f.kind === 'strength'
      ? { ...base, sets: f.sets.map((s) => ({ reps: num(s.reps), kg: num(s.kg) })).filter((s) => s.reps != null || s.kg != null), rest: num(f.rest), minutes: num(f.minutes), kcal: num(f.kcal) }
      : { ...base, minutes: num(f.minutes), distanceKm: num(f.distanceKm), level: num(f.level), kcal: num(f.kcal) })));
  };
  return (
    <Sheet title={existing ? 'Change exercise' : 'Add exercise'} onClose={onClose}
      actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.name.trim()} onClick={save}>Save</Button></>}>
      <Field label="Exercise (type anything)"><input value={f.name} autoComplete="off" placeholder="e.g. leg press" onChange={(e) => { set({ name: e.target.value }); setPicked(false); }} /></Field>
      {matches.length > 0 && (
        <ul aria-label="Matching exercises" className="divide-y divide-line rounded-xl border border-line bg-raised">
          {matches.map((m) => <li key={m.name}><button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left" onClick={() => choose(m.name, m.kind)}><span>{m.name}</span><span className="text-xs text-muted">{m.kind === 'cardio' ? 'Cardio' : 'Weights'}</span></button></li>)}
        </ul>
      )}
      {last && <p className="text-xs text-muted">Last time, {fmtDate(last.date)}: {describe(last.entry)}</p>}
      <Segmented label="Type" options={[{ value: 'strength', label: 'Weights' }, { value: 'cardio', label: 'Cardio' }]} value={f.kind} onChange={(kind) => set({ kind })} />
      {f.kind === 'strength' ? (
        <>
          {f.sets.map((s, i) => (
            <div key={i} className="flex items-end gap-2">
              <span className="w-10 flex-none pb-3 text-xs font-bold text-muted">Set {i + 1}</span>
              <div className="min-w-0 flex-1"><NumberInput label="Reps" value={s.reps} onChange={(reps) => set({ sets: f.sets.map((x, n) => (n === i ? { ...x, reps } : x)) })} /></div>
              <div className="min-w-0 flex-1"><NumberInput label="Weight (kg)" value={s.kg} onChange={(kg) => set({ sets: f.sets.map((x, n) => (n === i ? { ...x, kg } : x)) })} /></div>
              <button type="button" aria-label={`Remove set ${i + 1}`} disabled={f.sets.length === 1} className="h-11 w-9 flex-none text-muted disabled:opacity-30" onClick={() => set({ sets: f.sets.filter((_, n) => n !== i) })}>✕</button>
            </div>
          ))}
          <Button className="w-full" onClick={() => set({ sets: [...f.sets, { ...f.sets[f.sets.length - 1] }] })}>Add a set</Button>
          <NumberInput label="Rest between sets (seconds)" value={f.rest} onChange={(rest) => set({ rest })} />
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="Time (minutes)" value={f.minutes} onChange={(minutes) => set({ minutes })} />
          <NumberInput label="Distance (km)" value={f.distanceKm} onChange={(distanceKm) => set({ distanceKm })} />
          <NumberInput label="Level" value={f.level} onChange={(level) => set({ level })} />
          <NumberInput label="Calories (kcal)" value={f.kcal} onChange={(kcal) => set({ kcal })} />
        </div>
      )}
    </Sheet>
  );
}

/** Choose which watch workouts to bring in, each onto its own day. */
function Import({ found, onClose, onDone }: { found: Imported[]; onClose: () => void; onDone: (message: string) => void }) {
  const { daily, today } = useApp();
  const have = new Set(daily.flatMap((d) => d.workout ?? []).map((e) => e.watchId));
  const recent = found.filter((w) => w.date >= addDays(today, -90) && !have.has(w.entry.watchId)).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 100);
  const [off, setOff] = useState<string[]>([]);
  const chosen = recent.filter((w) => !off.includes(w.entry.watchId!));
  const save = async () => {
    try {
      for (const date of new Set(chosen.map((w) => w.date))) {
        const stored = (await db.daily.get(date))?.workout ?? [];
        await saveDaily(date, { workout: [...stored, ...chosen.filter((w) => w.date === date).map((w) => ({ ...w.entry, id: crypto.randomUUID() }))] });
      }
      onDone(`Added ${chosen.length} workout${chosen.length === 1 ? '' : 's'}.`);
    } catch (e) {
      onDone(`Not saved: ${(e as Error).message}`);
    }
  };
  return (
    <Sheet title="Workouts from your watch" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!chosen.length} onClick={save}>Add {chosen.length}</Button></>}>
      {!recent.length && <p>No new workouts from the last 90 days were found in that file.</p>}
      {recent.map((w) => (
        <label key={w.entry.watchId} className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={!off.includes(w.entry.watchId!)} onChange={() => setOff((o) => (o.includes(w.entry.watchId!) ? o.filter((x) => x !== w.entry.watchId) : [...o, w.entry.watchId!]))} />
          <span><span className="font-semibold">{w.entry.name}</span> <span className="text-muted">{fmtDate(w.date)}</span><span className="block text-xs text-muted">{describe({ ...w.entry, kind: 'cardio', id: '' })}</span></span>
        </label>
      ))}
    </Sheet>
  );
}

export default function WorkoutTracker({ date }: { date: string }) {
  const { daily, state, protocol, today } = useApp();
  const list = daily.find((d) => d.date === date)?.workout ?? [];
  const [editing, setEditing] = useState<WorkoutExercise | { name: string } | 'new' | null>(null);
  const [removing, setRemoving] = useState<WorkoutExercise | null>(null);
  const [found, setFound] = useState<Imported[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [extra, setExtra] = useState(() => downloaded().length);
  const file = useRef<HTMLInputElement>(null);
  const planned = dayPlan(date, { state, protocol, today }).exercises.filter((e) => e.plannedSets).map((e) => e.swappedFor ?? e.name).filter((n) => !list.some((x) => x.name === n));
  const t = workoutTotals(list);
  const save = (workout: WorkoutExercise[]) => saveDaily(date, { workout: workout.length ? workout : undefined }).catch((e: Error) => setMessage(`Not saved: ${e.message}`));
  const read = async (f: File) => {
    setBusy(true);
    setMessage('');
    try {
      const { readWatchFile } = await import('../lib/watchImport');
      setFound(await readWatchFile(f));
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
      <Button variant="primary" className="flex w-full items-center justify-center gap-2" onClick={() => setEditing('new')}><Icon name="plus" className="h-5 w-5" />Add exercise</Button>
      {planned.length > 0 && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold text-muted">From this day's plan</p>
          <div className="flex gap-2 overflow-x-auto pb-1">{planned.map((n) => <Button key={n} className="flex-none whitespace-nowrap" onClick={() => setEditing({ name: n })}>{n}</Button>)}</div>
        </div>
      )}
      {list.length > 0 && (
        <>
          <ul className="mt-3 divide-y divide-line">
            {list.map((e) => (
              <li key={e.id} className="py-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" className="min-w-0 flex-1 text-left" aria-label={`Change ${e.name}`} onClick={() => setEditing(e)}>
                    <span className="block font-semibold">{e.name}</span>
                    <span className="block text-xs text-muted">{describe(e) || 'Tap to add the details'}</span>
                  </button>
                  <button type="button" aria-label={`Remove ${e.name}`} className="flex h-11 w-11 flex-none items-center justify-center text-muted" onClick={() => setRemoving(e)}><Icon name="trash" className="h-5 w-5" /></button>
                </div>
                {e.kind === 'strength' && !!e.rest && <RestTimer seconds={e.rest} />}
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-sm font-bold">{[t.sets && `${t.sets} sets`, t.volumeKg && `${t.volumeKg.toLocaleString('en-GB')} kg lifted`, t.minutes && `${t.minutes} min`, t.distanceKm && `${t.distanceKm} km`, t.kcal && `${t.kcal} kcal`].filter(Boolean).join(' · ')}</p>
        </>
      )}
      <div className="mt-3 grid gap-2 border-t border-line pt-3">
        <Button disabled={busy} onClick={() => file.current!.click()}>{busy ? 'Working…' : 'Import from your watch'}</Button>
        {!extra && <Button disabled={busy} onClick={fetchLibrary}>Get the full exercise library (800+)</Button>}
      </div>
      <input ref={file} type="file" accept=".zip,.xml,.tcx" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} />
      {message && <p role="status" className="mt-2 text-sm font-semibold text-warn">{message}</p>}
      {editing && <Editor date={date} initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSave={(entry) => { setEditing(null); void save(list.some((x) => x.id === entry.id) ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry]); }} />}
      {found && <Import found={found} onClose={() => setFound(null)} onDone={(m) => { setFound(null); setMessage(m); }} />}
      {removing && (
        <Modal title="Are you sure you want to remove this?" actions={<><Button variant="primary" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={() => { void save(list.filter((x) => x.id !== removing.id)); setRemoving(null); }}>Remove</Button></>}>
          <p><strong>{removing.name}</strong> will be taken off your record for {fmtDate(date)}.</p>
        </Modal>
      )}
    </Card>
  );
}
