import { useState } from 'react';
import { useApp } from '../data';
import { addDays, fmtDate } from '../engine/dates';
import Pager, { span } from './Pager';
import type { Daily } from '../types';

/** Seven days as bars, the latest last, with the goal as a line across them. Earlier weeks are a tap away. */
export default function MiniWeek({ pick, goal, colour, label }: { pick: (d: Daily) => number | undefined; goal?: number; colour: string; label: string }) {
  const { daily, today } = useApp();
  const [back, setBack] = useState(0);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6 - 7 * back)).map((date) => {
    const d = daily.find((x) => x.date === date);
    return { date, value: (d && pick(d)) || 0 };
  });
  const top = Math.max(goal ?? 0, ...days.map((d) => d.value), 1);
  const counted = days.filter((d) => d.value);
  const earlier = daily.some((d) => d.date < days[0].date && pick(d));
  const range = back ? span(days[0].date, days[6].date) : 'Last 7 days';
  const spoken = days.map((d) => `${fmtDate(d.date, { weekday: 'long' })} ${d.value.toLocaleString('en-GB')}`).join(', ');
  return (
    <div className="mt-3">
      <div role="img" aria-label={`${label}, ${range}: ${spoken}`}>
        <div aria-hidden className="relative flex h-16 items-end gap-2">
          {goal != null && <span className="absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `${(goal / top) * 100}%` }} />}
          {days.map((d) => <span key={d.date} className={`flex-1 rounded-t-md ${d.value ? colour : 'bg-raised'} ${d.date === today ? '' : 'opacity-60'}`} style={{ height: d.value ? `${Math.max(6, (d.value / top) * 100)}%` : '6%' }} />)}
        </div>
        <div aria-hidden className="mt-1 flex gap-2 text-center text-xs text-muted">
          {days.map((d) => <span key={d.date} className={`flex-1 ${d.date === today ? 'font-bold text-ink' : ''}`}>{fmtDate(d.date, { weekday: 'narrow' })}</span>)}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">{counted.length ? `Average ${Math.round(counted.reduce((n, d) => n + d.value, 0) / counted.length).toLocaleString('en-GB')} a day${goal != null ? ` · goal reached on ${counted.filter((d) => d.value >= goal).length}` : ''}` : 'Nothing recorded in these days.'}</p>
      <Pager className="mt-1" label={range} earlier={earlier} later={back > 0} onEarlier={() => setBack(back + 1)} onLater={() => setBack(back - 1)} />
    </div>
  );
}
