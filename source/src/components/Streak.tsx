import { useEffect, useId, useRef, useState } from 'react';
import { useRolled } from '../lib/motion';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { fmtDate } from '../engine/dates';
import { MEDALS, currentStreak, scoreDay, weekOf, type GoalKey, type Medal, type StreakData } from '../engine/streaks';
import { waterGoal } from '../lib/waterGoal';
import { dayDetail } from '../engine/dayDetail';
import { guard } from '../engine/targets';
import { prefs } from '../lib/prefs';
import InfoButton from './Info';
import HabitsSheet from './goals/Habits';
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

/** Today, before anything is in: the same dashed ring as an empty day, brighter, asking to be filled. */
const AddMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="var(--color-muted)" strokeWidth="2" className="h-8 w-8 flex-none">
    <circle cx="12" cy="12" r="9" strokeDasharray="3 3" />
    <path d="M12 8.5v7M8.5 12h7" stroke="var(--color-ink)" strokeLinecap="round" />
  </svg>
);

const Tick = ({ done, pop }: { done: boolean; pop?: boolean }) => (
  <span aria-label={done ? 'Done' : 'To do'} className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border text-xs font-black ${pop ? 'tick-pop' : ''} ${done ? 'border-volt bg-volt text-on-volt' : 'border-line'}`}>{done ? '✓' : ''}</span>
);

const ARC = 'M 37.3 182.7 A 100 100 0 1 1 178.7 182.7';
const ARC_LENGTH = 471.2;

/** How much of a day is in, as an open circle that fills as things are entered. `day` names a day that is not today. */
function Dial({ done, total, day }: { done: number; total: number; day?: string }) {
  const gradient = useId();
  const share = done / Math.max(1, total);
  const percent = Math.round(share * 100);
  // The circle fills from empty when first seen, then rolls on from wherever it was.
  const rolled = useRolled(percent, 'today percent', 0);
  return (
    <div role="img" aria-label={`${percent} percent of ${day ?? 'today'} done: ${done} of ${total}`} className="relative mx-auto mb-1 w-[11.625rem] max-w-full">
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
        <span className="mt-1 text-[0.6875rem] tracking-[0.14em] whitespace-nowrap text-muted uppercase">percent of {day?.slice(0, 3) ?? 'today'}</span>
      </div>
    </div>
  );
}

export default function Streak() {
  // Only the week shows until it is asked for, and the choice is remembered.
  const [expanded, setExpanded] = useState(prefs.streakOpen);
  const toggle = () => { prefs.setStreakOpen(!expanded); setExpanded(!expanded); };
  const [history, setHistory] = useState(false);
  const data = useStreakData();
  const { today } = data;
  const run = currentStreak(data);
  const now = scoreDay(today, data);
  // Today unless an earlier day in the week has been tapped.
  const [picked, setPicked] = useState<string | null>(null);
  const past = picked && picked < today && weekOf(today).includes(picked) ? picked : null;
  const shown = past ? scoreDay(past, data) : now;
  const { profile } = data.state;
  const detail = past ? dayDetail(past, data, !!profile && guard(profile).hideNumbers) : {};
  const weekday = past ? fmtDate(past, { weekday: 'long' }) : '';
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
  // Tapping today brings the row of weekdays up under the header while the list opens, over the same 300ms.
  const week = useRef<HTMLOListElement>(null);
  const [dock, setDock] = useState(0);
  useEffect(() => {
    const row = week.current;
    if (!dock || !row) return;
    const from = scrollY;
    const length = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
    let frame = 0;
    let began: number | undefined;
    const step = (now: number) => {
      began ??= now;
      const t = length ? Math.min(1, (now - began) / length) : 1;
      const ease = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      // Measured each time, since the page grows as the list opens.
      const to = scrollY + row.getBoundingClientRect().top - parseFloat(getComputedStyle(row).scrollMarginTop);
      const here = t === 1 ? to : from + (to - from) * ease;
      scrollTo({ top: here, behavior: 'instant' });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A finger on the screen takes over.
    const stop = () => cancelAnimationFrame(frame);
    addEventListener('touchstart', stop, { once: true, passive: true });
    addEventListener('wheel', stop, { once: true, passive: true });
    return () => {
      stop();
      removeEventListener('touchstart', stop);
      removeEventListener('wheel', stop);
    };
  }, [dock]);
  const showToday = () => {
    setPicked(null);
    setExpanded(true);
    prefs.setStreakOpen(true);
    setDock((n) => n + 1);
  };
  const open = (key: GoalKey) => {
    const kind = OPENS[key];
    if (kind) dispatchEvent(new CustomEvent('athlete-os:log', { detail: kind }));
  };
  return (
    <section className="card rounded-3xl border border-line bg-surface px-4 pt-4">
      <header className="mb-2 flex min-h-11 items-center gap-2">
        <h2 className="text-[0.6875rem] font-bold tracking-[0.14em] whitespace-nowrap uppercase">{past ? fmtDate(past, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Today'}</h2>
        <InfoButton topic="streaks" />
        <span className="ml-auto text-xs whitespace-nowrap text-muted">{run} {run === 1 ? 'day' : 'days'} streak</span>
      </header>
      <Dial done={shown.done} total={shown.goals.length} day={past ? weekday : undefined} />
      <ol ref={week} className="-mx-2.5 grid scroll-mt-[calc(var(--header-h)+0.25rem)] grid-cols-7 gap-0.5 text-center">
        {weekOf(today).map((date) => {
          const later = date > today;
          const { medal } = later ? { medal: null } : scoreDay(date, data);
          const on = date === (past ?? today);
          return (
            <li key={date} className={later ? 'opacity-40' : ''}>
              <button type="button" disabled={later} aria-pressed={on} onClick={() => (date === today ? showToday() : setPicked(date))}
                aria-label={`${date === today ? 'Today' : fmtDate(date, { weekday: 'long' })}: ${label(medal) ?? (later ? 'still to come' : 'nothing entered')}${date === today ? '. Show what to add' : ''}`}
                className={`flex w-full flex-col items-center gap-1 rounded-xl py-1.5 ${on && date !== today ? 'bg-raised ring-1 ring-volt ring-inset' : ''}`}>
                <span aria-hidden className={`text-xs font-bold ${date === today ? 'text-volt' : on ? '' : 'text-muted'}`}>{fmtDate(date, { weekday: 'narrow' })}</span>
                {date === today && !medal ? <AddMark /> : <MedalMark medal={medal} />}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex justify-center">
        <button type="button" aria-haspopup="dialog" onClick={() => setHistory(true)} className="min-h-11 px-3 text-xs font-bold text-volt">Habit history ›</button>
      </div>
      {history && <HabitsSheet onClose={() => setHistory(false)} />}
      {/* Kept in the page so it can open and close smoothly; out of reach while closed. */}
      <div id="streak-goals" inert={!(expanded || past)} className={`grid transition-[grid-template-rows,visibility] duration-300 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none ${expanded || past ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}>
      <div className="min-h-0 overflow-hidden"><div className="pb-4">
      <p className="mt-3 text-sm font-bold" role="status">{past
        ? shown.medal ? `${weekday}: ${label(shown.medal)}. ${shown.done} of ${shown.goals.length} done.` : `${weekday}: nothing entered.`
        : now.medal ? `Today: ${label(now.medal)}. ${now.done} of ${now.goals.length} done.` : 'Add one thing to keep your streak going.'}</p>
      <ul className="mt-2 divide-y divide-line">
        {past ? shown.goals.map((g) => (
          // A day gone by is for reading: nothing here opens a form.
          <li key={g.key} className="flex min-h-11 items-center gap-3 py-1 text-sm">
            <Tick done={g.done} />
            <span className="flex-none font-semibold">{g.label}</span>
            <span className="min-w-0 flex-1 text-right text-xs text-muted">{g.key === 'supplements' ? g.hint : detail[g.key] || 'Not recorded'}</span>
          </li>
        )) : now.goals.map((g) => (
          <li key={g.key} className={`flex items-center gap-2 ${g.key === 'rest' && !g.done ? 'py-2' : ''}`}>
            <button type="button" onClick={() => open(g.key)} className="flex min-h-11 flex-1 items-center gap-3 text-left text-sm">
              <Tick done={g.done} pop={earned.includes(g.key)} />
              {/* Beside the rest button there is no room for the hint alongside, so it goes underneath. */}
              {g.key === 'rest' && !g.done
                ? <span className="flex-1 font-semibold">{g.label}<span className="block text-xs font-normal text-muted">{g.hint}</span></span>
                : <><span className="flex-1 font-semibold">{g.label}</span>{g.hint && <span className="text-xs text-muted">{g.hint}</span>}</>}
              <span aria-hidden className="text-muted">›</span>
            </button>
            {g.key === 'rest' && !g.done && <Button className="min-h-9! flex-none border border-line px-3! py-1! text-xs" onClick={() => void saveDaily(today, { rested: true })}>I'm resting</Button>}
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid grid-cols-4 gap-1 text-center">
        {MEDALS.map((m) => <div key={m.value} className="flex flex-col items-center"><MedalMark medal={m.value} className="h-5 w-5" /><dt className="text-xs font-bold">{m.label}</dt><dd className="text-[0.625rem] leading-tight text-muted">{m.rule}</dd></div>)}
      </dl>
      </div></div>
      </div>
      {past
        ? <Button className="mb-4 w-full" onClick={() => setPicked(null)}>Back to today</Button>
        : <Expander open={expanded} onToggle={toggle} controls="streak-goals" label="today’s streak goals" />}
    </section>
  );
}
