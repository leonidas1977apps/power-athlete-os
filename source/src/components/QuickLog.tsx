import { useState } from 'react';
import { useApp } from '../data';
import { Sheet } from './Info';
import Icon, { type IconName } from './Icons';
import { FoodAdd, LoggedFood } from './FoodDiary';
import { Morning, SessionForm } from './LogForms';
import { EventPlanner, InjuryLog } from './Journal';
import Photos from './Photos';
import Water from './Water';
import Wellbeing from './Wellbeing';
import WorkoutTracker from './WorkoutTracker';
import type { Device } from '../types';

const CHOICES = [
  ['food', 'food', 'Food', 'Camera, barcode or by hand'],
  ['water', 'water', 'Water', 'A glass or a bottle'],
  ['body', 'weight', 'Weight and sleep', 'Your morning check-in'],
  ['workout', 'training', 'Workout', 'Sets and reps, or cardio'],
  ['session', 'training', 'Training and day', 'Session, effort and notes'],
  ['mood', 'mood', 'How you feel', 'Mood and journal'],
  ['injury', 'training', 'Injury', 'A niggle, strain or tear'],
  ['event', 'food', 'Planned event', 'Birthday, meal out, trip'],
  ['photo', 'camera', 'Progress photo', 'Kept only on this device'],
] as const satisfies readonly (readonly [string, IconName, string, string])[];

type Kind = (typeof CHOICES)[number][0];

/** The same logging pieces as the Log screen, in a sheet that opens from anywhere. */
function LogSheet({ onClose }: { onClose: () => void }) {
  const { today } = useApp();
  const [kind, setKind] = useState<Kind | null>(null);
  const [device, setDevice] = useState<Device>('Hume');
  const title = CHOICES.find((c) => c[0] === kind)?.[2] ?? 'What are you logging?';
  return (
    <Sheet title={title} onClose={onClose}>
      {!kind && CHOICES.map(([k, icon, label, hint]) => (
        <button key={k} type="button" onClick={() => setKind(k)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-raised p-3 text-left">
          <Icon name={icon} className="h-7 w-7 text-volt" />
          <span><span className="block text-base font-bold">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
        </button>
      ))}
      {kind && <button type="button" onClick={() => setKind(null)} className="min-h-11 text-sm font-semibold underline">‹ Log something else</button>}
      {kind === 'food' && <><FoodAdd date={today} /><LoggedFood date={today} /></>}
      {kind === 'water' && <Water date={today} />}
      {kind === 'body' && <Morning date={today} device={device} onDevice={setDevice} />}
      {kind === 'session' && <SessionForm date={today} />}
      {kind === 'workout' && <WorkoutTracker date={today} />}
      {kind === 'mood' && <Wellbeing date={today} />}
      {kind === 'injury' && <InjuryLog />}
      {kind === 'event' && <EventPlanner />}
      {kind === 'photo' && <Photos date={today} />}
    </Sheet>
  );
}

export default function QuickLog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" data-tour="log" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-volt pr-4 pl-3 text-sm font-black text-on-volt">
        <Icon name="plus" className="h-5 w-5" />
        Log
      </button>
      {open && <LogSheet onClose={() => setOpen(false)} />}
    </>
  );
}
