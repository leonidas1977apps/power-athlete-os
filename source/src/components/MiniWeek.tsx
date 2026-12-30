import { useApp } from '../data';
import { addDays, fmtDate } from '../engine/dates';
import type { Daily } from '../types';

/** The last seven days as bars, today last, with the goal as a line across them. */
export default function MiniWeek({ pick, goal, colour, label }: { pick: (d: Daily) => number | undefined; goal?: number; colour: string; label: string }) {
  const { daily, today } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((date) => {
    const d = daily.find((x) => x.date === date);
    return { date, value: (d && pick(d)) || 0 };
  });
  const top = Math.max(goal ?? 0, ...days.map((d) => d.value), 1);
  const spoken = days.map((d) => `${fmtDate(d.date, { weekday: 'long' })} ${d.value.toLocaleString('en-GB')}`).join(', ');
  return (
    <div role="img" aria-label={`${label}, last seven days: ${spoken}`} className="mt-3">
      <div aria-hidden className="relative flex h-16 items-end gap-2">
        {goal != null && <span className="absolute inset-x-0 border-t border-dashed border-muted/60" style={{ bottom: `${(goal / top) * 100}%` }} />}
        {days.map((d) => <span key={d.date} className={`flex-1 rounded-t-md ${d.value ? colour : 'bg-raised'} ${d.date === today ? '' : 'opacity-60'}`} style={{ height: d.value ? `${Math.max(6, (d.value / top) * 100)}%` : '6%' }} />)}
      </div>
      <div aria-hidden className="mt-1 flex gap-2 text-center text-xs text-muted">
        {days.map((d) => <span key={d.date} className={`flex-1 ${d.date === today ? 'font-bold text-ink' : ''}`}>{fmtDate(d.date, { weekday: 'narrow' })}</span>)}
      </div>
    </div>
  );
}
