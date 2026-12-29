import { useState } from 'react';
import { useApp } from '../data';
import { patchState } from '../db';
import { Sheet } from './Info';
import { Button } from './ui';

export type Area = 'lower' | 'upper';

export const AREAS = {
  lower: {
    key: 'rehabLower',
    button: 'Achilles or knee sore',
    title: 'Protect Achilles and knees',
    what: 'For a flare-up in the lower body, such as a sore Achilles or an aching knee.',
    how: 'Jumping, sprinting and deep lowering under load are replaced with steadier work, mostly pushing and pedalling, so you keep training without poking the sore spot.',
    activity: 'lowerActivity',
  },
  upper: {
    key: 'rehabUpper',
    button: 'Shoulder or elbow sore',
    title: 'Protect shoulders and elbows',
    what: 'For a flare-up in the upper body, such as a cranky shoulder or elbow.',
    how: 'Free weights and overhead or racquet work are replaced with machines and a neutral grip (palms facing each other), which are easier on the joint.',
    activity: 'upperActivity',
  },
} as const;

/** Explains a protect mode, and what it changes, before switching it on or off. */
export function RehabSheet({ area, onClose }: { area: Area; onClose: () => void }) {
  const { state, protocol } = useApp();
  const a = AREAS[area];
  const on = state[a.key];
  const swaps = Object.values(protocol.sessions).flatMap((s) => s.exercises.filter((e) => e.region === area && e.sub));
  const set = () => {
    void patchState({ [a.key]: !on });
    onClose();
  };
  return (
    <Sheet title={a.title} onClose={onClose}
      actions={<><Button onClick={onClose}>{on ? 'Keep on' : 'Not now'}</Button><Button variant="primary" onClick={set}>{on ? 'Switch off' : 'Switch on'}</Button></>}>
      <p>{a.what}</p>
      <p>{a.how}</p>
      <div>
        <strong className="block text-volt">What changes while it is on</strong>
        <ul className="divide-y divide-line">
          {swaps.map((e) => (
            <li key={e.name} className="py-1.5"><span className="text-muted line-through">{e.name}</span><span className="block">{e.sub}</span></li>
          ))}
          <li className="py-1.5"><span className="text-muted">{area === 'lower' ? 'Padel, classes and cardio' : 'Padel and classes'} become:</span><span className="block">{protocol.rehab[a.activity]}</span></li>
        </ul>
      </div>
      <p>Also: {protocol.rehab.reminders.join('; ')}.</p>
      <p className="text-muted">If a swap still hurts, stop it. Pain that is sharp, worsening or lasting needs a physiotherapist.</p>
    </Sheet>
  );
}

export function RehabButtons() {
  const { state } = useApp();
  const [open, setOpen] = useState<Area | null>(null);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-sm font-bold">Something sore?</p>
      <p className="mb-2 text-xs text-muted">Tap to see what would change before you switch it on.</p>
      <div className="grid gap-2">
        {(Object.keys(AREAS) as Area[]).map((area) => {
          const on = state[AREAS[area].key];
          return (
            <button key={area} type="button" aria-haspopup="dialog" onClick={() => setOpen(area)}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-semibold ${on ? 'border-volt bg-volt text-on-volt' : 'border-line bg-raised'}`}>
              <span>{on ? `✓ ${AREAS[area].title}: on` : AREAS[area].button}</span>
              <span aria-hidden>›</span>
            </button>
          );
        })}
      </div>
      {open && <RehabSheet area={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
