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
      {/* Floats above the bottom bar on every screen. */}
      <button type="button" data-tour="log" aria-label="Log" aria-haspopup="dialog" onClick={() => setOpen(true)} className="fixed right-[calc(env(safe-area-inset-right)+1rem)] bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-volt text-on-volt shadow-lg shadow-black/40 active:scale-95">
        <Icon name="plus" className="h-7 w-7" />
      </button>
      {open && <LogSheet onClose={() => setOpen(false)} />}
    </>
  );
}
