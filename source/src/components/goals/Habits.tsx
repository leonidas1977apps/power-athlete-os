// A month at a glance: a dot for every day, filled in by what was entered.
import { useState } from 'react';
import { MEDALS, scoreDay, type GoalKey } from '../../engine/streaks';
import { addDays, fmtDate, mondayOf, weekdayIndex } from '../../engine/dates';
import { Sheet } from '../Info';
import { MedalMark, useStreakData } from '../Streak';

const ROWS: { keys: GoalKey[]; title: string; colour: string }[] = [
  { keys: ['food'], title: 'Food diary', colour: 'bg-food' },
  { keys: ['water'], title: 'Water', colour: 'bg-water' },
  { keys: ['training', 'rest'], title: 'Training and rest', colour: 'bg-train' },
  { keys: ['body'], title: 'Weight and sleep', colour: 'bg-body' },
  { keys: ['mood'], title: 'How you feel', colour: 'bg-volt' },
  { keys: ['supplements'], title: 'Supplements', colour: 'bg-accent2' },
];

const monthDays = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
};
const weekOf = (date: string) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i));
const shift = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

export default function HabitsSheet({ onClose }: { onClose: () => void }) {
  const data = useStreakData();
  const { today } = data;
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = [...data.daily.map((d) => d.date), ...data.scans.map((s) => s.date), today].sort()[0].slice(0, 7);
  const dates = monthDays(month);
  const scored = new Map([...new Set([...dates, ...weekOf(today)])].filter((d) => d <= today).map((d) => [d, scoreDay(d, data)]));
  const hit = (date: string, keys: GoalKey[]) => !!scored.get(date)?.goals.some((g) => keys.includes(g.key) && g.done);
  const past = dates.filter((d) => d <= today);
  const rows = ROWS.filter((r) => r.keys[0] !== 'supplements' || data.state.extras !== false);
  const medals = MEDALS.map((m) => ({ ...m, count: past.filter((d) => scored.get(d)?.medal === m.value).length }));
  const round = 'h-11 w-11 flex-none rounded-full bg-raised text-lg disabled:opacity-30';
  return (
    <Sheet tall title="Habits" onClose={onClose}>
      <p className="text-muted">See what is working: consistency across the things you record.</p>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Earlier month" disabled={month <= first} onClick={() => setMonth(shift(month, -1))} className={round}>‹</button>
        <p aria-live="polite" className="flex-1 text-center text-base font-bold">{fmtDate(`${month}-01`, { month: 'long', year: 'numeric' })}</p>
        <button type="button" aria-label="Later month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shift(month, 1))} className={round}>›</button>
      </div>
      <div className="rounded-2xl bg-raised p-3">
        <div aria-hidden className="grid grid-cols-7 gap-1 text-center text-xs text-muted">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
        <ol className="mt-1 grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: weekdayIndex(dates[0]) }, (_, i) => <li key={`pad${i}`} aria-hidden />)}
          {dates.map((d) => {
            const medal = d <= today ? scored.get(d)?.medal ?? null : null;
            return (
              <li key={d} aria-label={`${fmtDate(d, { day: 'numeric', month: 'long' })}: ${d > today ? 'still to come' : medal ?? 'nothing entered'}`} className={`flex flex-col items-center py-0.5 ${d > today ? 'opacity-30' : ''}`}>
                <MedalMark medal={medal} className="h-6 w-6" />
                <span aria-hidden className={`text-[0.625rem] ${d === today ? 'font-black text-volt' : 'text-muted'}`}>{Number(d.slice(8))}</span>
              </li>
            );
          })}
        </ol>
        <dl className="mt-2 grid grid-cols-4 border-t border-line pt-2 text-center">
          {medals.map((m) => <div key={m.value}><dd className="text-lg font-black tabular-nums">{m.count}</dd><dt className="text-xs text-muted">{m.label}</dt></div>)}
        </dl>
      </div>
      <ul className="grid grid-cols-2 gap-3">
        {rows.map((r) => {
          const week = weekOf(today).filter((d) => d <= today);
          return (
            <li key={r.title} className="rounded-2xl bg-raised p-3">
              <p className="text-sm font-bold">{r.title}</p>
              <p className="text-xs text-muted">{past.filter((d) => hit(d, r.keys)).length} of {past.length} days</p>
              <div aria-hidden className="mt-2 grid grid-cols-7 justify-items-center gap-y-2">
                {Array.from({ length: weekdayIndex(dates[0]) }, (_, i) => <span key={`pad${i}`} />)}
                {dates.map((d) => <span key={d} className={`h-2.5 w-2.5 rounded-full ${d <= today && hit(d, r.keys) ? r.colour : 'bg-surface'} ${d > today ? 'opacity-40' : ''}`} />)}
              </div>
              <p className="mt-2 text-xs text-muted">This week <strong className="text-sm text-ink tabular-nums">{week.filter((d) => hit(d, r.keys)).length}/7</strong></p>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
