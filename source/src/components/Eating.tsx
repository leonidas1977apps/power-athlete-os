import { useState } from 'react';
import { useApp, useNow } from '../data';
import { db, patchState } from '../db';
import { addDays, fmtDuration, localDate, weekdayIndex } from '../engine/dates';
import { eatingStatus, eatingWindow, toClock, toMin } from '../engine/eating';
import { dayPlan } from '../engine/plan';
import { dayStartHour } from '../engine/targets';
import { Sheet } from './Info';
import FastStages from './FastStages';
import { Badge, Button, Card, Chip, Field } from './ui';
import type { AppState, EatingTimes, Protocol } from '../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Times to start from before anyone has chosen their own. */
export const startingTimes = (protocol: Protocol): EatingTimes => ({ usual: protocol.windows['16:8'].start, days: {}, log: {} });

export const nutritionOf = (state: AppState, protocol: Protocol, today: string) => (d: string) => dayPlan(d, { state, protocol, today }).nutrition;

/** Usual first meal, later nights and days off. Used in setup and in the editing sheet. */
export function EatingFields({ value, onChange }: { value: EatingTimes; onChange: (t: EatingTimes) => void }) {
  const late = DAYS.map((_, i) => i).filter((i) => value.days[i]?.last);
  const [lateTime, setLateTime] = useState(value.days[late[0]]?.last ?? '22:00');
  const setDay = (i: number, patch: EatingTimes['days'][number]) => {
    const day = JSON.parse(JSON.stringify({ ...value.days[i], ...patch }));
    onChange({ ...value, days: { ...value.days, [i]: day } });
  };
  return (
    <div className="space-y-3">
      <Field label="When do you usually have your first meal?"><input type="time" value={value.usual} onChange={(e) => e.target.value && onChange({ ...value, usual: e.target.value })} /></Field>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted">Nights you often eat later</p>
        <div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <Chip key={d} on={!!value.days[i]?.last} onClick={() => setDay(i, { last: value.days[i]?.last ? undefined : lateTime })}>{d}</Chip>)}</div>
        {late.length > 0 && (
          <div className="mt-2"><Field label="Last meal on those nights">
            <input type="time" value={lateTime} onChange={(e) => {
              const t = e.target.value;
              if (!t) return;
              setLateTime(t);
              onChange({ ...value, days: { ...value.days, ...Object.fromEntries(late.map((i) => [i, { ...value.days[i], last: t }])) } });
            }} />
          </Field></div>
        )}
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted">Days off fasting</p>
        <div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <Chip key={d} on={!!value.days[i]?.off} onClick={() => setDay(i, { off: value.days[i]?.off ? undefined : true })}>{d}</Chip>)}</div>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold underline">Different first meal on some days</summary>
        <div className="grid grid-cols-2 gap-2 pt-1">{DAYS.map((d, i) => <Field key={d} label={d}><input type="time" value={value.days[i]?.first ?? value.usual} onChange={(e) => setDay(i, { first: e.target.value && e.target.value !== value.usual ? e.target.value : undefined })} /></Field>)}</div>
      </details>
      <p className="text-xs text-muted">The length of your window follows your fasting pattern. After a late night, the next opening moves back so you fast for just as long.</p>
    </div>
  );
}

export function EatingSheet({ onClose }: { onClose: () => void }) {
  const { state, protocol } = useApp();
  const [value, setValue] = useState(state.eating ?? startingTimes(protocol));
  return (
    <Sheet title="Your eating times" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" className="flex-1" onClick={() => { void patchState({ eating: value }); onClose(); }}>Save</Button></>}>
      <EatingFields value={value} onChange={setValue} />
    </Sheet>
  );
}

/** Where today's eating window stands, with one tap to say what really happened. */
export default function EatingCard({ children }: { children?: React.ReactNode }) {
  const { state, protocol, today } = useApp();
  const now = useNow(15_000);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<'ate' | 'done' | 'last' | null>(null);
  const [time, setTime] = useState('');
  const times = state.eating;

  if (!times) {
    return (
      <Card title="Eating window" info="eatingWindow">
        <p className="text-sm">Tell APEX when you usually eat and it will count down to your window, and remind you if you like.</p>
        <Button variant="primary" className="mt-3 w-full" onClick={() => setEditing(true)}>Set my eating times</Button>
        {children}
        {editing && <EatingSheet onClose={() => setEditing(false)} />}
      </Card>
    );
  }

  const of = nutritionOf(state, protocol, today);
  const w = eatingWindow(today, of, times);
  const next = eatingWindow(addDays(today, 1), of, times);
  const log = times.log[today] ?? {};
  // Still "yesterday" in the small hours: carry the clock on past midnight.
  const wall = now.getHours() * 60 + now.getMinutes();
  const clock = localDate(now) !== localDate(new Date(now.getTime() - dayStartHour(state.profile?.bedtime) * 3_600_000)) ? wall + 1440 : wall;
  const status = w && eatingStatus(clock, w, log);

  /** Changes today's entry in what is stored, keeping a month of history. */
  const note = async (patch: EatingTimes['log'][string], date = today) => {
    const stored = ((await db.config.get('state'))!.value as AppState).eating!;
    const entry = JSON.parse(JSON.stringify({ ...stored.log[date], ...patch }));
    const kept = Object.fromEntries(Object.entries({ ...stored.log, [date]: entry }).filter(([d]) => d >= addDays(today, -31)));
    await patchState({ eating: { ...stored, log: kept } });
    setAsking(null);
  };
  const ask = (what: 'ate' | 'done' | 'last') => { setAsking(what); setTime(what === 'last' && w ? toClock(w.close) : toClock(wall)); };
  const moved = w && !log.first && w.open !== w.usualOpen;
  const day = (m: number) => (m >= 1440 ? `${toClock(m)} (after midnight)` : toClock(m));
  // Minutes since the last meal, when fasting now. While the window is open there is no telling.
  const since = !w || status === 'eating' ? undefined : Math.max(0, clock - (status === 'before' ? (w.lastMeal ?? w.open - w.fastHours * 60) : log.done ? toMin(log.done) : w.close));

  let headline = 'No fasting today';
  let detail = next ? `Tomorrow your window is ${toClock(next.open)} to ${toClock(next.close)}.` : '';
  let progress: number | null = null;
  if (w && status === 'before') {
    headline = `Eat from ${toClock(w.open)}`;
    detail = `${fmtDuration((w.open - clock) * 60_000)} to go.`;
    const from = w.lastMeal ?? w.open - w.fastHours * 60;
    progress = (clock - from) / (w.open - from);
  } else if (w && status === 'eating') {
    headline = 'Eating window open';
    detail = `${fmtDuration((w.close - clock) * 60_000)} left. Last meal by ${day(w.close)}.`;
  } else if (w) {
    const ended = log.done ? toMin(log.done) : w.close;
    headline = 'Fasting';
    detail = next ? `Next meal from ${toClock(next.open)} tomorrow, ${fmtDuration((next.open + 1440 - clock) * 60_000)} away.` : 'Tomorrow has no eating window.';
    if (next) progress = (clock - ended) / (next.open + 1440 - ended);
  }

  return (
    <Card title="Eating window" info="eatingWindow" right={w ? <Badge tone={status === 'eating' ? 'volt' : 'plain'}>{w.fastHours}:{24 - w.fastHours}</Badge> : undefined}>
      <p className="text-2xl font-black">{headline}</p>
      <p className="text-sm">{detail}</p>
      {progress != null && <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-volt" style={{ width: `${Math.max(0, Math.min(100, progress * 100))}%` }} /></div>}
      {w && <p className="mt-2 text-xs text-muted">Today: {toClock(w.open)} to {day(w.close)}.{next && ` Tomorrow from ${toClock(next.open)}.`}</p>}
      {moved && (
        <div className="mt-2 rounded-xl border border-line bg-raised p-3 text-sm">
          <p>{w.open > w.usualOpen ? `Moved from ${toClock(w.usualOpen)} after a late last meal, so you still fast for ${w.fastHours} hours.` : `Brought forward from ${toClock(w.usualOpen)} after an early start. Your times ease back by up to an hour a day.`}</p>
          {status === 'before' && <Button className="mt-2" onClick={() => void note({ first: toClock(w.usualOpen) })}>Keep {toClock(w.usualOpen)} today</Button>}
        </div>
      )}
      {w && <FastStages hours={since == null ? undefined : since / 60} />}
      {asking ? (
        <div className="mt-3 rounded-xl border border-volt p-3">
          <Field label={asking === 'ate' ? 'When did you first eat?' : asking === 'done' ? 'When did you finish your last meal?' : 'Latest you will eat tonight'}><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          <div className="mt-2 flex gap-2">
            <Button onClick={() => setAsking(null)}>Cancel</Button>
            <Button variant="primary" className="flex-1" disabled={!time} onClick={() => void note(asking === 'ate' && w && toMin(time) < w.open ? { ate: time, first: time } : { [asking]: time })}>Save</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {status === 'before' && <Button variant="danger" onClick={() => void note({ first: toClock(wall), ate: toClock(wall) })}>End fast now</Button>}
          {status === 'closed' && <Button variant="danger" onClick={() => void note({ last: toClock(wall + 60), done: undefined })}>End fast now</Button>}
          {status === 'eating' && <Button variant="primary" onClick={() => void note({ done: toClock(wall) })}>Start fast now</Button>}
          {status === 'before' && <Button onClick={() => ask('ate')}>I’ve already eaten</Button>}
          {w && status !== 'closed' && <Button onClick={() => ask('last')}>Eating later tonight</Button>}
          {status === 'closed' && <Button onClick={() => ask('done')}>Change last meal time</Button>}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-semibold underline">
        <button type="button" className="min-h-11" onClick={() => setEditing(true)}>Configure</button>
        {log.off && <button type="button" className="min-h-11" onClick={() => void note({ off: false })}>Fast today after all</button>}
        {!w && !log.off && times.days[weekdayIndex(today)]?.off && <button type="button" className="min-h-11" onClick={() => void note({ off: false })}>Fast today anyway</button>}
        {(log.ate || log.done || log.first || log.last) && <button type="button" className="min-h-11" onClick={() => void note({ ate: undefined, done: undefined, first: undefined, last: undefined })}>Undo today’s changes</button>}
      </div>
      {children}
      {editing && <EatingSheet onClose={() => setEditing(false)} />}
    </Card>
  );
}
