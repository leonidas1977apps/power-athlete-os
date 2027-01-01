import { useEffect, useState } from 'react';
import { useApp } from '../data';
import { hidesNumbers } from '../engine/targets';
import { useSlide } from '../lib/motion';
import { Sheet } from './Info';
import Icon, { type IconName } from './Icons';
import { FoodAdd, LoggedFood } from './FoodDiary';
import { Morning, SessionForm } from './LogForms';
import { EventPlanner, InjuryLog } from './Journal';
import Photos from './Photos';
import Supplements from './Supplements';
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
  ['supplements', 'food', 'Supplements', 'Tick off what you have taken'],
  ['photo', 'camera', 'Progress photo', 'Kept only on this device'],
] as const satisfies readonly (readonly [string, IconName, string, string])[];

type Kind = (typeof CHOICES)[number][0];

/** The same logging pieces as the Log screen, in a sheet that opens from anywhere. */
function LogSheet({ onClose, initial }: { onClose: () => void; initial: Kind | null }) {
  const { today, state } = useApp();
  const [kind, setKind] = useState<Kind | null>(initial);
  const [device, setDevice] = useState<Device>('Hume');
  // A workout can be saved to an earlier day, which the tracker then shows.
  const [workDate, setWorkDate] = useState(today);
  const title = kind === 'body' ? (hidesNumbers(state.profile) ? 'Sleep' : 'Morning check-in') : CHOICES.find((c) => c[0] === kind)?.[2] ?? 'What are you logging?';
  // A form pushes in over the list of choices; going back pulls the list in again.
  const slide = useSlide(kind ? 1 : 0);
  return (
    <Sheet title={title} onClose={onClose}>
      <div ref={slide} className="space-y-3">
      {!kind && CHOICES.filter(([k]) => (k !== 'supplements' || state.extras !== false) && (k !== 'photo' || !hidesNumbers(state.profile))).map(([k, icon, label, hint]) => [k, icon, k === 'body' && hidesNumbers(state.profile) ? 'Sleep' : label, hint] as const).map(([k, icon, label, hint]) => (
        <button key={k} type="button" onClick={() => setKind(k)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line bg-raised p-3 text-left">
          <Icon name={icon} className="h-7 w-7 text-volt" />
          <span><span className="block text-base font-bold">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
        </button>
      ))}
      {kind && <button type="button" onClick={() => setKind(null)} className="min-h-11 text-sm link">‹ Log something else</button>}
      {kind === 'food' && <><FoodAdd date={today} /><LoggedFood date={today} /></>}
      {kind === 'water' && <Water date={today} />}
      {kind === 'body' && <Morning date={today} device={device} onDevice={setDevice} />}
      {kind === 'session' && <SessionForm date={today} />}
      {kind === 'workout' && <WorkoutTracker date={workDate} onDate={setWorkDate} />}
      {kind === 'mood' && <Wellbeing date={today} />}
      {kind === 'injury' && <InjuryLog />}
      {kind === 'event' && <EventPlanner />}
      {kind === 'supplements' && <Supplements date={today} />}
      {kind === 'photo' && <Photos date={today} />}
      </div>
    </Sheet>
  );
}

export default function QuickLog() {
  // false: closed. null: the list of choices.
  const [open, setOpen] = useState<Kind | null | false>(false);
  // Other parts of the app, such as the streak card, can open the sheet at a particular form.
  useEffect(() => {
    const ask = (e: Event) => setOpen((e as CustomEvent<Kind>).detail);
    addEventListener('athlete-os:log', ask);
    return () => removeEventListener('athlete-os:log', ask);
  }, []);
  return (
    <>
      {/* Floats above the bottom bar on every screen. */}
      <button type="button" data-tour="log" aria-label="Log" aria-haspopup="dialog" onClick={() => setOpen(null)} className="fixed right-[calc(env(safe-area-inset-right)+1rem)] bottom-[calc(env(safe-area-inset-bottom)+5rem)] fab z-40 flex h-14 w-14 items-center justify-center rounded-[18px] bg-volt text-on-volt shadow-lg shadow-black/40 active:scale-95">
        <Icon name="plus" className="h-7 w-7" />
      </button>
      {open !== false && <LogSheet initial={open} onClose={() => setOpen(false)} />}
    </>
  );
}
