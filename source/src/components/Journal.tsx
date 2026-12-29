import { useState } from 'react';
import { useApp } from '../data';
import { patchState } from '../db';
import { fmtDate } from '../engine/dates';
import { EVENT_SIZES, INJURY_AREAS, activeInjuries, areaLabel, injuryDays } from '../engine/journal';
import { guard } from '../engine/targets';
import { Button, Card, Field, Modal, Segmented } from './ui';
import type { Injury, PlannedEvent } from '../types';

const SEVERITY = { niggle: 'Niggle', strain: 'Strain or sprain', tear: 'Tear or worse' } as const;

function Confirm({ what, onYes, onNo }: { what: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title="Are you sure you want to remove this?" actions={<><Button variant="primary" onClick={onNo}>Keep it</Button><Button variant="danger" onClick={onYes}>Remove</Button></>}>
      <p><strong>{what}</strong> will be taken off your record.</p>
    </Modal>
  );
}

export function InjuryLog() {
  const { state, today } = useApp();
  const all = state.injuries ?? [];
  const [area, setArea] = useState('');
  const [severity, setSeverity] = useState<Injury['severity']>('niggle');
  const [start, setStart] = useState(today);
  const [notes, setNotes] = useState('');
  const [removing, setRemoving] = useState<Injury | null>(null);
  const save = (injuries: Injury[]) => void patchState({ injuries });
  const add = () => {
    save([...all, { id: crypto.randomUUID(), area, severity, start, ...(notes.trim() && { notes: notes.trim() }) }]);
    setArea('');
    setNotes('');
  };
  const active = activeInjuries(all, today);
  const past = all.filter((i) => !active.includes(i)).reverse();
  return (
    <Card title="Injury log" info="injuries">
      {!active.length && <p className="text-sm text-muted">Nothing healing right now.</p>}
      <ul className="divide-y divide-line">
        {active.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span><span className="font-semibold">{areaLabel(i.area)}</span> <span className="text-muted">· {SEVERITY[i.severity]}</span><span className="block text-xs text-muted">Day {injuryDays(i, today)}, since {fmtDate(i.start)}{i.notes ? ` · ${i.notes}` : ''}</span></span>
            <Button onClick={() => save(all.map((x) => (x.id === i.id ? { ...x, end: today } : x)))}>Healed</Button>
          </li>
        ))}
      </ul>
      <details className="mt-2 text-sm">
        <summary className="min-h-11 cursor-pointer content-center font-bold">Log an injury</summary>
        <div className="space-y-3">
          <Field label="Where?">
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Choose…</option>
              {INJURY_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
          </Field>
          <Segmented label="How bad" options={(Object.keys(SEVERITY) as Injury['severity'][]).map((value) => ({ value, label: SEVERITY[value].split(' ')[0] }))} value={severity} onChange={setSeverity} />
          <Field label="When did it start?"><input type="date" value={start} max={today} onChange={(e) => e.target.value && setStart(e.target.value)} /></Field>
          <Field label="Notes (optional)"><input value={notes} maxLength={120} onChange={(e) => setNotes(e.target.value)} /></Field>
          {severity === 'tear' && <p className="font-semibold text-warn">▲ Please have a tear seen by a doctor or physiotherapist before training around it.</p>}
          <Button variant="primary" className="w-full" disabled={!area} onClick={add}>Add to injury log</Button>
        </div>
      </details>
      {past.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-bold">History ({past.length})</summary>
          <ul className="divide-y divide-line">
            {past.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-1">
                <span>{areaLabel(i.area)} <span className="text-muted">· {fmtDate(i.start)} · {injuryDays(i, today)} days</span></span>
                <button type="button" className="min-h-11 text-xs text-muted underline" onClick={() => setRemoving(i)}>Remove</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {removing && <Confirm what={`${areaLabel(removing.area)}, ${fmtDate(removing.start)}`} onNo={() => setRemoving(null)} onYes={() => { save(all.filter((x) => x.id !== removing.id)); setRemoving(null); }} />}
    </Card>
  );
}

export function EventPlanner() {
  const { state, today } = useApp();
  const all = state.events ?? [];
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [size, setSize] = useState<PlannedEvent['size']>('medium');
  const [removing, setRemoving] = useState<PlannedEvent | null>(null);
  const profile = state.profile;
  const noCut = profile && (guard(profile).noDeficit || guard(profile).hideNumbers);
  const save = (events: PlannedEvent[]) => void patchState({ events });
  const add = () => {
    save([...all, { id: crypto.randomUUID(), date, name: name.trim() || 'Event', size }]);
    setName('');
  };
  const sorted = [...all].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Card title="Planned events" info="events">
      <p className="mb-2 text-sm text-muted">{noCut ? 'Note birthdays and meals out. Based on your setup answers, your targets are never trimmed afterwards.' : 'Birthdays, meals out, trips. Enjoy them; we even things out gently in the week after.'}</p>
      <ul className="divide-y divide-line">
        {sorted.slice(0, 6).map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2 py-1 text-sm">
            <span><span className="font-semibold">{e.name}</span><span className="block text-xs text-muted">{fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {EVENT_SIZES[e.size].label}</span></span>
            <button type="button" className="min-h-11 text-xs text-muted underline" onClick={() => setRemoving(e)}>Remove</button>
          </li>
        ))}
      </ul>
      <details className="mt-2 text-sm">
        <summary className="min-h-11 cursor-pointer content-center font-bold">Add an event</summary>
        <div className="space-y-3">
          <Field label="What is it?"><input value={name} maxLength={60} placeholder="e.g. Sam's birthday" onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Date"><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
          <Segmented label="How big" options={(Object.keys(EVENT_SIZES) as PlannedEvent['size'][]).map((value) => ({ value, label: { small: 'Small', medium: 'Meal out', big: 'Big one' }[value] }))} value={size} onChange={setSize} />
          <Button variant="primary" className="w-full" onClick={add}>Add event</Button>
        </div>
      </details>
      {removing && <Confirm what={`${removing.name}, ${fmtDate(removing.date)}`} onNo={() => setRemoving(null)} onYes={() => { save(all.filter((x) => x.id !== removing.id)); setRemoving(null); }} />}
    </Card>
  );
}
