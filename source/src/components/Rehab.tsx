import { useState } from 'react';
import { useApp } from '../data';
import { patchState } from '../db';
import { STARTER_SESSIONS, starterReason } from '../engine/starter';
import { JOINTS, adapt, soreOf, sorePatch, type Joint } from '../engine/joints';
import { Sheet } from './Info';
import { JointPicker } from './Pickers';
import { Button } from './ui';

/** Explains what a sore joint changes before switching the protection on or off. */
export function SoreSheet({ joint, onClose }: { joint: Joint; onClose: () => void }) {
  const { state, protocol } = useApp();
  const j = JOINTS.find((x) => x.key === joint)!;
  const sore = soreOf(state);
  const on = sore.includes(joint);
  const changes = [...new Map((starterReason(state.profile) ? STARTER_SESSIONS : Object.values(protocol.sessions)).flatMap((s) => s.exercises).map((e) => [e.name, { e, ...(starterReason(state.profile) ? { caution: adapt(e, [joint]).caution ?? (adapt(e, [joint]).swappedFor && 'Go easy, and skip it if it hurts.'), swappedFor: undefined } : adapt(e, [joint])) }])).values()].filter((x) => x.swappedFor || x.caution);
  const set = () => {
    void patchState(sorePatch(on ? sore.filter((x) => x !== joint) : [...sore, joint]));
    onClose();
  };
  return (
    <Sheet title={`Protect: ${j.label.toLowerCase()}`} onClose={onClose}
      actions={<><Button onClick={onClose}>{on ? 'Keep on' : 'Not now'}</Button><Button variant="primary" onClick={set}>{on ? 'Switch off' : 'Switch on'}</Button></>}>
      <p>{j.advice}</p>
      <div>
        <strong className="block text-volt">What changes while it is on</strong>
        <ul className="divide-y divide-line">
          {changes.map(({ e, swappedFor, caution }) => (
            <li key={e.name} className="py-1.5">
              {swappedFor ? <><span className="text-muted line-through">{e.name}</span><span className="block">{swappedFor}</span></> : <><span>{e.name}</span><span className="block text-xs text-warn">{caution}</span></>}
            </li>
          ))}
          <li className="py-1.5"><span className="text-muted">{j.side === 'lower' ? 'Padel, classes and cardio' : 'Padel and classes'} become:</span><span className="block">{j.side === 'lower' ? protocol.rehab.lowerActivity : protocol.rehab.upperActivity}</span></li>
        </ul>
      </div>
      <p className="text-muted">If a swap still hurts, stop it. Pain that is sharp, worsening or lasting needs a physiotherapist or doctor.</p>
    </Sheet>
  );
}

export function SorePicker() {
  const { state } = useApp();
  const [open, setOpen] = useState<Joint | null>(null);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-sm font-bold">Something sore?</p>
      <p className="mb-2 text-xs text-muted">Tap a joint to see what would change before you switch it on.</p>
      <JointPicker value={soreOf(state)} onToggle={setOpen} />
      {open && <SoreSheet joint={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
