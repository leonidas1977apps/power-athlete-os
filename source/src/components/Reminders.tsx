import { useEffect, useState } from 'react';
import { useApp } from '../data';
import { eatingWindow, toMin, windowPrompts } from '../engine/eating';
import { EatingSheet, nutritionOf } from './Eating';
import { beforeBed, calendarFile, due, reminders, windDown, type Kind, type Reminder, type ReminderSettings } from '../engine/reminders';
import { DRINKS_BEFORE, SCREENS_BEFORE, slowToSleep, wakesAtNight } from '../engine/sleepHabits';
import { waterGoal } from '../lib/waterGoal';
import { askPermission, loadReminders, notify, permission, saveReminders } from '../lib/reminders';
import { deliver } from '../backup';
import { prefs } from '../lib/prefs';
import { Button, Card, Field, Toggle } from './ui';

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Watches the clock while the app is open or recently in the background. */
export function ReminderHost() {
  const { daily, today, state, protocol } = useApp();
  const [shown, setShown] = useState<Reminder | null>(null);
  const water = daily.find((d) => d.date === today)?.water ?? 0;
  const fasting = !!state.activeFast;
  const window = state.eating ? eatingWindow(today, nutritionOf(state, protocol, today), state.eating) : null;
  const windowKey = window ? `${window.open}-${window.close}` : '';
  useEffect(() => {
    let last = hhmm(new Date());
    const look = () => {
      const now = hhmm(new Date());
      // Past midnight the clock starts again.
      const chosen = loadReminders();
      const prompts: Reminder[] = chosen.fasting.on ? windowPrompts(window).map((p) => ({ ...p, id: `fasting-${p.time}`, kind: 'fasting' })) : [];
      // No prompt to eat while the window is shut.
      const inWindow = (r: Reminder) => r.kind !== 'meals' || !window || (toMin(r.time) >= window.open && toMin(r.time) <= window.close);
      const found = due([...reminders(chosen).filter(inWindow), ...prompts].sort((a, b) => a.time.localeCompare(b.time)), now < last ? '' : last, now)
        .filter((r) => !(r.kind === 'water' && water >= waterGoal(state.profile)) && !(r.kind === 'meals' && fasting));
      last = now;
      // After a long gap, one nudge of each kind is enough.
      for (const r of new Map(found.map((f) => [f.kind, f])).values()) {
        setShown(r);
        void notify(r);
      }
    };
    const id = setInterval(look, 20_000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', look); };
  }, [water, fasting, windowKey]);
  if (!shown) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+9.5rem)] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-volt bg-surface p-3 text-sm shadow-lg">
      <span><span className="block font-bold">{shown.title}</span><span className="text-muted">{shown.body}</span></span>
      <Button onClick={() => setShown(null)}>OK</Button>
    </div>
  );
}

function Times({ label, times, onChange }: { label: string; times: string[]; onChange: (t: string[]) => void }) {
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {times.map((t, i) => <Field key={i} label={`${label} ${i + 1}`}><input type="time" value={t} onChange={(e) => onChange(times.map((x, n) => (n === i ? e.target.value : x)))} /></Field>)}
      </div>
      <div className="flex gap-4 text-sm underline">
        {times.length < 6 && <button type="button" className="min-h-11" onClick={() => onChange([...times, '12:00'])}>Add a time</button>}
        {times.length > 1 && <button type="button" className="min-h-11" onClick={() => onChange(times.slice(0, -1))}>Remove last</button>}
      </div>
    </div>
  );
}

/** Asked once on each device: nothing reminds anyone until they have said yes here or in their account. */
export function ReminderConsent({ onDone }: { onDone: () => void }) {
  const { state } = useApp();
  const [want, setWant] = useState<Record<Kind, boolean>>(() => {
    // Nothing is ticked for anyone: each one is their own choice.
    const s = loadReminders();
    return { water: s.water.on, meals: s.meals.on, supplements: s.supplements.on, sleep: s.sleep.on, screens: s.screens.on, drinks: s.drinks.on, fasting: s.fasting.on };
  });
  const [blocked, setBlocked] = useState(false);
  const kinds: [Kind, string, string][] = [['water', 'Water', 'Through the day'], ['meals', 'Meals', 'At mealtimes']];
  if (state.extras !== false) kinds.push(['supplements', 'Supplements', 'When a dose is due']);
  kinds.push(['sleep', 'Sleep', 'Before bed']);
  const habits = state.profile?.sleep;
  kinds.push(['screens', 'Screens off', slowToSleep(habits) ? 'Suggested from your sleep answers' : 'An hour before bed']);
  kinds.push(['drinks', 'Last drink', wakesAtNight(habits) ? 'Suggested from your sleep answers' : 'Two hours before bed']);
  const fasts = state.profile?.eating === '16:8' || state.profile?.eating === '18:6' || state.profile?.eating === 'programme';
  if (fasts) kinds.push(['fasting', 'Eating window', 'When it opens and closes']);
  const save = (on: boolean) => {
    const s = loadReminders();
    saveReminders({ water: { ...s.water, on: on && want.water }, meals: { ...s.meals, on: on && want.meals }, supplements: { ...s.supplements, on: on && want.supplements && state.extras !== false }, sleep: { on: on && want.sleep, times: s.sleep.on ? s.sleep.times : [windDown(state.profile?.bedtime)] }, screens: { on: on && want.screens, times: s.screens.on ? s.screens.times : [beforeBed(state.profile?.bedtime, SCREENS_BEFORE)] }, drinks: { on: on && want.drinks, times: s.drinks.on ? s.drinks.times : [beforeBed(state.profile?.bedtime, DRINKS_BEFORE)] }, fasting: { on: on && want.fasting && fasts } });
  };
  const allow = async () => {
    save(true);
    if ((await askPermission()) === 'granted') onDone();
    else setBlocked(true);
  };
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-5 py-8">
      <header className="text-center">
        <h1 className="text-2xl font-black">Want reminders?</h1>
        <p className="mt-1 text-sm text-muted">APEX only sends them if you agree. They are made on this device, and arrive while the app is open.</p>
      </header>
      {blocked ? (
        <>
          <p role="alert" className="text-sm text-warn">▲ Notifications were not allowed, so reminders will only show inside the app. You can change this in your device's settings.</p>
          <Button variant="primary" onClick={onDone}>Continue</Button>
        </>
      ) : (
        <>
          <div className="card space-y-2 rounded-3xl border border-line bg-surface p-4">{kinds.map(([kind, label, hint]) => <Toggle key={kind} label={label} hint={hint} checked={want[kind]} onChange={(on) => setWant({ ...want, [kind]: on })} />)}</div>
          <Button variant="primary" className="fab min-h-13 !rounded-full text-base" disabled={!kinds.some(([kind]) => want[kind])} onClick={() => void allow()}>Allow reminders</Button>
          <Button className="!rounded-full" onClick={() => { save(false); onDone(); }}>No thanks</Button>
          <p className="text-center text-xs text-muted">Set your own times, or change your answer, in your account.</p>
        </>
      )}
    </main>
  );
}

export default function ReminderSettingsCard() {
  const { today, state } = useApp();
  const [s, setS] = useState(() => {
    const saved = loadReminders();
    const bed = state.profile?.bedtime;
    const start = (kept: { on: boolean; times: string[] }, time: string) => (kept.on ? kept : { on: false, times: [time] });
    return { ...saved, sleep: start(saved.sleep, windDown(bed)), screens: start(saved.screens, beforeBed(bed, SCREENS_BEFORE)), drinks: start(saved.drinks, beforeBed(bed, DRINKS_BEFORE)) };
  });
  const [allowed, setAllowed] = useState(permission);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const save = (next: ReminderSettings) => { saveReminders(next); setS(next); };
  const set = <K extends Kind>(kind: K, patch: Partial<ReminderSettings[K]>) => {
    save({ ...s, [kind]: { ...s[kind], ...patch } });
    // Switching one on is the moment to ask.
    if ((patch as { on?: boolean }).on && allowed === 'default') void askPermission().then(setAllowed);
  };
  const all = reminders(s);
  const test = async () => setMessage((await notify({ id: 'test', title: 'APEX test', body: 'Notifications are working.' })) ? 'Sent. Check your notifications.' : 'It could not be shown on this device.');
  return (
    <Card title="Reminders" info="reminders">
      <Toggle label="Water" checked={s.water.on} onChange={(on) => set('water', { on })} />
      {s.water.on && (
        <div className="grid grid-cols-3 gap-2 pb-2">
          <Field label="From"><input type="time" value={s.water.from} onChange={(e) => set('water', { from: e.target.value })} /></Field>
          <Field label="Until"><input type="time" value={s.water.to} onChange={(e) => set('water', { to: e.target.value })} /></Field>
          <Field label="Every"><select value={s.water.every} onChange={(e) => set('water', { every: Number(e.target.value) })}>{[1, 2, 3, 4].map((h) => <option key={h} value={h}>{h} h</option>)}</select></Field>
        </div>
      )}
      <Toggle label="Meals" checked={s.meals.on} onChange={(on) => set('meals', { on })} />
      {s.meals.on && <Times label="Meal" times={s.meals.times} onChange={(times) => set('meals', { times })} />}
      <Toggle label="Supplements" checked={s.supplements.on} onChange={(on) => set('supplements', { on })} />
      {s.supplements.on && <Times label="Dose" times={s.supplements.times} onChange={(times) => set('supplements', { times })} />}
      <Toggle label="Sleep" checked={s.sleep.on} onChange={(on) => set('sleep', { on })} />
      {s.sleep.on && <Times label="Reminder" times={s.sleep.times} onChange={(times) => set('sleep', { times })} />}
      {(['screens', 'drinks'] as const).map((kind) => (
        <div key={kind}>
          <Toggle label={kind === 'screens' ? 'Screens off' : 'Last drink of the evening'} hint={kind === 'screens' ? 'Time to put your phone away' : 'Water reminders stop from this time'} checked={s[kind].on} onChange={(on) => set(kind, { on })} />
          {s[kind].on && <Field label={kind === 'screens' ? 'Screens off at' : 'Last drink at'}><input type="time" value={s[kind].times[0]} onChange={(e) => e.target.value && set(kind, { times: [e.target.value] })} /></Field>}
        </div>
      ))}

      {state.profile && state.profile.eating !== 'open' && (
        <>
          <Toggle label="Eating window" hint="Open, closing soon and closed, from your eating times" checked={s.fasting.on} onChange={(on) => set('fasting', { on })} />
          <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => setEditing(true)}>Edit eating times</button>
          {editing && <EatingSheet onClose={() => setEditing(false)} />}
        </>
      )}

      <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
        {allowed === 'granted' && <><p className="font-semibold text-volt">✓ Notifications allowed</p><Button className="w-full" onClick={test}>Send a test notification</Button></>}
        {allowed === 'default' && <Button variant="primary" className="w-full" onClick={() => void askPermission().then(setAllowed)}>Allow notifications</Button>}
        {allowed === 'denied' && <p className="text-warn">▲ Notifications are blocked. Turn them on for APEX in your device's settings.</p>}
        {allowed === 'unsupported' && <p className="text-warn">▲ This browser cannot show notifications. On iPhone, add the app to your home screen first.</p>}
        <p className="text-muted">The app can only remind you while it is open. For reminders when it is closed, add the same times to your device's calendar.</p>
        <Button variant="primary" className="w-full" disabled={!all.length} onClick={() => void deliver('apex-reminders.ics', 'text/calendar', calendarFile(all, today))}>Add {all.length || ''} to my calendar</Button>
        {message && <p role="status" className="font-semibold">{message}</p>}
      </div>
    </Card>
  );
}
