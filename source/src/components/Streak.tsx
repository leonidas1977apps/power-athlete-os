import { useState } from 'react';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { fmtDate } from '../engine/dates';
import { MEDALS, currentStreak, scoreDay, weekOf, type GoalKey, type Medal, type StreakData } from '../engine/streaks';
import { DEFAULT_GOAL } from '../engine/water';
import { prefs } from '../lib/prefs';
import InfoButton from './Info';
import { Button } from './ui';

const COLOUR: Record<Medal, string> = { bronze: '#d08a4e', silver: '#c3ccd8', gold: '#f5c542', diamond: '#7fe3f5' };
/** Where a tap on a goal goes. Supplements are ticked further down the same screen. */
const OPENS: Partial<Record<GoalKey, string>> = { mood: 'mood', body: 'body', food: 'food', water: 'water', training: 'workout', rest: 'workout' };

export function useStreakData(): StreakData {
  const { daily, scans, state, protocol, supplements, today } = useApp();
  return { daily, scans, state, protocol, supplements, today, waterGoal: prefs.waterGoal() || DEFAULT_GOAL };
}

/** Each medal has its own shape as well as its colour. */
export function MedalMark({ medal, className = 'h-8 w-8' }: { medal: Medal | null; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`flex-none ${className}`}>
      {!medal ? <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-line)" strokeWidth="2" strokeDasharray="3 3" />
        : medal === 'diamond' ? <><path d="M6 4h12l4 6-10 11L2 10z" fill={COLOUR.diamond} /><path d="M2 10h20M9 4l-2 6 5 11 5-11-2-6" fill="none" stroke="#0a3540" strokeWidth="1" strokeLinejoin="round" /></>
          : <><circle cx="12" cy="12" r="10" fill={COLOUR[medal]} />{Array.from({ length: medal === 'gold' ? 3 : medal === 'silver' ? 2 : 1 }, (_, i, ) => <rect key={i} x={12 - (medal === 'gold' ? 5 : medal === 'silver' ? 3 : 1) + i * 4} y="8" width="2" height="8" rx="1" fill="#231a0c" />)}</>}
    </svg>
  );
}

export default function Streak() {
  // Only the week shows until it is asked for, and the choice is remembered.
  const [expanded, setExpanded] = useState(prefs.streakOpen);
  const toggle = () => { prefs.setStreakOpen(!expanded); setExpanded(!expanded); };
  const data = useStreakData();
  const { today } = data;
  const run = currentStreak(data);
  const now = scoreDay(today, data);
  const label = (m: Medal | null) => MEDALS.find((x) => x.value === m)?.label;
  const open = (key: GoalKey) => {
    const kind = OPENS[key];
    if (kind) dispatchEvent(new CustomEvent('athlete-os:log', { detail: kind }));
    else document.querySelector('[data-goal="supplements"]')?.scrollIntoView({ behavior: 'smooth' });
  };
  return (
    <section className="card rounded-3xl border border-line bg-surface p-4">
      <header className="relative mb-2 flex min-h-11 items-center gap-2">
        <button type="button" aria-label="Show today's streak goals" aria-expanded={expanded} onClick={toggle} className="absolute inset-0 rounded-xl" />
        <h2 className="text-sm font-bold tracking-wide whitespace-nowrap uppercase">Your streak</h2>
        <span className="relative inline-flex"><InfoButton topic="streaks" /></span>
        <span className="ml-auto text-sm font-black whitespace-nowrap">{run} day{run === 1 ? '' : 's'} in a row</span>
        <span aria-hidden className="text-muted">{expanded ? '▲' : '▼'}</span>
      </header>
      <ol className="grid grid-cols-7 gap-1 text-center">
        {weekOf(today).map((date) => {
          const { medal } = date > today ? { medal: null } : scoreDay(date, data);
          return (
            <li key={date} aria-label={`${fmtDate(date, { weekday: 'long' })}: ${label(medal) ?? (date > today ? 'still to come' : 'nothing entered')}`} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 ${date === today ? 'bg-raised' : ''} ${date > today ? 'opacity-40' : ''}`}>
              <span aria-hidden className="text-xs font-bold text-muted">{fmtDate(date, { weekday: 'narrow' })}</span>
              <MedalMark medal={medal} />
            </li>
          );
        })}
      </ol>
      {expanded && <>
      <p className="mt-3 text-sm font-bold" role="status">{now.medal ? `Today: ${label(now.medal)}. ${now.done} of ${now.goals.length} done.` : 'Add one thing to keep your streak going.'}</p>
      <ul className="mt-2 divide-y divide-line">
        {now.goals.map((g) => (
          <li key={g.key} className="flex items-center gap-2">
            <button type="button" onClick={() => open(g.key)} className="flex min-h-11 flex-1 items-center gap-3 text-left text-sm">
              <span aria-label={g.done ? 'Done' : 'To do'} className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border text-xs font-black ${g.done ? 'border-volt bg-volt text-on-volt' : 'border-line'}`}>{g.done ? '✓' : ''}</span>
              <span className="flex-1 font-semibold">{g.label}</span>
              {g.hint && <span className="text-xs text-muted">{g.hint}</span>}
              <span aria-hidden className="text-muted">›</span>
            </button>
            {g.key === 'rest' && !g.done && <Button onClick={() => void saveDaily(today, { rested: true })}>I'm resting</Button>}
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid grid-cols-4 gap-1 text-center">
        {MEDALS.map((m) => <div key={m.value} className="flex flex-col items-center"><MedalMark medal={m.value} className="h-5 w-5" /><dt className="text-xs font-bold">{m.label}</dt><dd className="text-[0.625rem] leading-tight text-muted">{m.rule}</dd></div>)}
      </dl>
      </>}
    </section>
  );
}
