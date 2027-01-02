import { useLayoutEffect, useRef, useState } from 'react';
import { useApp } from '../data';
import { addDays, fmtDate } from '../engine/dates';
import { still } from '../lib/motion';
import { span } from './Pager';
import Pips, { weeksBack } from './Pips';
import type { Daily } from '../types';

/** Seven days as bars, the latest last, with the goal marked: one line across, or a step for each day. Swipe sideways for earlier weeks. */
export default function MiniWeek({ pick, goal, colour, label }: { pick: (d: Daily) => number | undefined; goal?: number | ((date: string) => number | undefined); colour: string; label: string }) {
  const aim = (date: string) => (typeof goal === 'function' ? goal(date) : goal);
  const { daily, today } = useApp();
  const first = daily.filter((d) => pick(d)).map((d) => d.date).sort()[0];
  const count = weeksBack(today, first);
  // Oldest first, so this week sits at the right-hand end.
  const weeks = Array.from({ length: count }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6 - 7 * (count - 1 - w))).map((date) => {
    const d = daily.find((x) => x.date === date);
    return { date, value: (d && pick(d)) || 0, goal: aim(date) };
  }));
  const [at, setAt] = useState(count - 1);
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = track.current!;
    el.scrollLeft = el.scrollWidth;
    setAt(count - 1);
  }, [count]);
  const show = (i: number) => track.current!.scrollTo({ left: i * track.current!.clientWidth, behavior: still() ? 'auto' : 'smooth' });
  const range = (i: number) => (i === count - 1 ? 'Last 7 days' : span(weeks[i][0].date, weeks[i][6].date));
  const shown = weeks[Math.min(at, count - 1)];
  const counted = shown.filter((d) => d.value);
  return (
    <div className="mt-3">
      <div ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))} className="-mx-1 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {weeks.map((days, w) => {
          const top = Math.max(...days.map((d) => Math.max(d.value, d.goal ?? 0)), 1);
          return (
            <div key={days[0].date} role="img" aria-hidden={w !== at} aria-label={`${label}, ${range(w)}: ${days.map((d) => `${fmtDate(d.date, { weekday: 'long' })} ${d.value.toLocaleString('en-GB')}${d.goal == null ? '' : ` of a ${d.goal.toLocaleString('en-GB')} goal`}`).join(', ')}`} className="w-full flex-none snap-start snap-always px-1">
              <div aria-hidden className="relative flex h-16 items-end gap-2">
                {typeof goal === 'number' && <span className="absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `${(goal / top) * 100}%` }} />}
                {days.map((d) => (
                  <span key={d.date} className="relative flex h-full flex-1 items-end">
                    <span className={`w-full rounded-t-md ${d.value ? colour : 'bg-raised'} ${d.date === today ? '' : 'opacity-60'}`} style={{ height: d.value ? `${Math.max(6, (d.value / top) * 100)}%` : '6%' }} />
                    {typeof goal === 'function' && d.goal != null && <span className="absolute -inset-x-1 border-t-2 border-dashed border-ink/70" style={{ bottom: `${(d.goal / top) * 100}%` }} />}
                  </span>
                ))}
              </div>
              <div aria-hidden className="mt-1 flex gap-2 text-center text-xs text-muted">
                {days.map((d) => <span key={d.date} className={`flex-1 ${d.date === today ? 'font-bold text-ink' : ''}`}>{fmtDate(d.date, { weekday: 'narrow' })}</span>)}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-muted">{counted.length ? `Average ${Math.round(counted.reduce((n, d) => n + d.value, 0) / counted.length).toLocaleString('en-GB')} a day${goal != null ? ` · goal reached on ${counted.filter((d) => d.goal != null && d.value >= d.goal).length}` : ''}` : 'Nothing recorded in these days.'}</p>
      {typeof goal === 'function' && <p className="text-xs text-muted">Dashed marks: what your plan expects you to burn each day.</p>}
      <Pips count={count} at={at} onPick={show} name={range} />
      {count > 1 && <p aria-live="polite" className="text-center text-xs"><span className="font-bold">{range(Math.min(at, count - 1))}</span> <span className="text-muted">· swipe for {at === count - 1 ? 'earlier weeks' : 'more'}</span></p>}
    </div>
  );
}
