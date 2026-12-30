import { useEffect, useId, useRef, useState } from 'react';
import { useRolled } from '../lib/motion';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { fmtDate } from '../engine/dates';
import { MEDALS, currentStreak, scoreDay, weekOf, type GoalKey, type Medal, type StreakData } from '../engine/streaks';
import { waterGoal } from '../lib/waterGoal';
import { prefs } from '../lib/prefs';
import InfoButton from './Info';
import { Button, Expander } from './ui';

const COLOUR: Record<Medal, string> = { bronze: '#d08a4e', silver: '#c3ccd8', gold: '#f5c542', diamond: '#7fe3f5' };
/** Which logging form a tap on a goal opens. */
const OPENS: Partial<Record<GoalKey, string>> = { mood: 'mood', body: 'body', food: 'food', water: 'water', training: 'workout', rest: 'workout', supplements: 'supplements' };

export function useStreakData(): StreakData {
  const { daily, scans, state, protocol, supplements, today } = useApp();
  return { daily, scans, state, protocol, supplements, today, waterGoal: waterGoal(state.profile) };
}

/** A disc for bronze, silver and gold; diamond has its own shape. */
export function MedalMark({ medal, className = 'h-8 w-8' }: { medal: Medal | null; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`flex-none ${className}`}>
      {!medal ? <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-line)" strokeWidth="2" strokeDasharray="3 3" />
        : medal === 'diamond' ? <path d="M6 4h12l4 6-10 11L2 10z" fill={COLOUR.diamond} />
          : <circle cx="12" cy="12" r="10" fill={COLOUR[medal]} />}
    </svg>
  );
}

const ARC = 'M 37.3 182.7 A 100 100 0 1 1 178.7 182.7';
const ARC_LENGTH = 471.2;

/** How much of today is in, as an open circle that fills as things are entered. */
function Dial({ done, total }: { done: number; total: number }) {
  const gradient = useId();
  const share = done / Math.max(1, total);
  const percent = Math.round(share * 100);
  // The circle fills from empty when first seen, then rolls on from wherever it was.
  const rolled = useRolled(percent, 'today percent', 0);
  return (
    <div role="img" aria-label={`${percent} percent of today done: ${done} of ${total}`} className="relative mx-auto mb-1 w-[11.625rem] max-w-full">
      <svg aria-hidden viewBox="0 0 216 205" className="block w-full" fill="none" strokeWidth="12" strokeLinecap="round">
        <defs>
          <linearGradient id={gradient} x1="0" x2="1">
            <stop offset="0" style={{ stopColor: 'var(--color-volt)' }} />
            <stop offset="1" style={{ stopColor: 'var(--color-accent2)' }} />
          </linearGradient>
        </defs>
        <path d={ARC} stroke="var(--color-raised)" />
        <path d={ARC} stroke={`url(#${gradient})`} strokeDasharray={ARC_LENGTH} strokeDashoffset={ARC_LENGTH * (1 - rolled / 100)} opacity={rolled > 0 ? 1 : 0} />
      </svg>
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[3.375rem] leading-none font-extralight tabular-nums">{Math.round(rolled)}</span>
        <span className="mt-1 text-[0.6875rem] tracking-[0.14em] whitespace-nowrap text-muted uppercase">percent of today</span>
      </div>
    </div>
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
  // A tick pops only when it has just been earned, not every time the list is shown.
  const done = now.goals.filter((g) => g.done).map((g) => g.key).join();
  const before = useRef(done);
  const [earned, setEarned] = useState<string[]>([]);
  useEffect(() => {
    const had = before.current.split(',');
    before.current = done;
    setEarned(done.split(',').filter((k) => k && !had.includes(k)));
  }, [done]);
  const open = (key: GoalKey) => {
    const kind = OPENS[key];
    if (kind) dispatchEvent(new CustomEvent('athlete-os:log', { detail: kind }));
  };
  return (
    <section className="card rounded-3xl border border-line bg-surface px-4 pt-4">
      <header className="mb-2 flex min-h-11 items-center gap-2">
        <h2 className="text-[0.6875rem] font-bold tracking-[0.14em] whitespace-nowrap uppercase">Today</h2>
        <InfoButton topic="streaks" />
        <span className="ml-auto text-sm font-black whitespace-nowrap">{run} day{run === 1 ? '' : 's'} in a row</span>
      </header>
      <Dial done={now.done} total={now.goals.length} />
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
      {expanded && <div id="streak-goals" className="pb-4">
      <p className="mt-3 text-sm font-bold" role="status">{now.medal ? `Today: ${label(now.medal)}. ${now.done} of ${now.goals.length} done.` : 'Add one thing to keep your streak going.'}</p>
      <ul className="mt-2 divide-y divide-line">
        {now.goals.map((g) => (
          <li key={g.key} className="flex items-center gap-2">
            <button type="button" onClick={() => open(g.key)} className="flex min-h-11 flex-1 items-center gap-3 text-left text-sm">
              <span aria-label={g.done ? 'Done' : 'To do'} className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border text-xs font-black ${earned.includes(g.key) ? 'tick-pop' : ''} ${g.done ? 'border-volt bg-volt text-on-volt' : 'border-line'}`}>{g.done ? '✓' : ''}</span>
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
      </div>}
      <Expander open={expanded} onToggle={toggle} controls="streak-goals" label="today’s streak goals" />
    </section>
  );
}
