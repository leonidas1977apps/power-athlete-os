// The simplified view: one big figure, a ring, and small tiles. The same information as the bars, drawn another way.
import type { ReactNode } from 'react';
import { useApp } from '../data';
import { addDays, fmtDate } from '../engine/dates';
import { prefs } from '../lib/prefs';
import type { Daily } from '../types';

export const useSimple = () => prefs.simple();

export function Ring({ share, colour, size = 'h-24 w-24', width = 10, track = 'var(--color-raised)', children }: { share: number; colour: string; size?: string; width?: number; track?: string; children?: ReactNode }) {
  const r = 50 - width / 2;
  const round = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(1, share || 0));
  return (
    <span aria-hidden className={`relative flex flex-none items-center justify-center ${size}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke={track} strokeWidth={width} />
        {filled > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${filled * round} ${round}`} className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none" />}
      </svg>
      {children}
    </span>
  );
}

export function Hero({ figure, of, note, share, colour, tone = '' }: { figure: ReactNode; of?: string; note: string; share: number; colour: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0">
        <span className={`text-4xl font-bold tracking-tight tabular-nums ${tone}`}>{figure}</span>
        {of && <span className="text-lg text-muted tabular-nums"> / {of}</span>}
        <span className="block text-sm text-muted">{note}</span>
      </p>
      <Ring share={share} colour={colour}><span className="text-sm font-bold tabular-nums">{Math.round((share || 0) * 100)}%</span></Ring>
    </div>
  );
}

export function Tiles({ items }: { items: { label: string; figure: string; of?: string; share?: number; colour: string }[] }) {
  return (
    <ul className="mt-3 flex gap-2">
      {items.map((t) => (
        <li key={t.label} className="flex min-w-0 flex-1 flex-col items-center rounded-2xl bg-raised p-2 text-center">
          <span className="text-base font-bold tabular-nums">{t.figure}{t.of && <span className="text-xs font-normal text-muted">/{t.of}</span>}</span>
          <span className="text-xs text-muted">{t.label}</span>
          {t.share != null
            ? <Ring share={t.share} colour={t.colour} size="h-10 w-10 mt-1" width={14} track="var(--color-surface)" />
            : <span aria-hidden className="mt-2 h-2.5 w-2.5 rounded-full" style={{ background: t.colour }} />}
        </li>
      ))}
    </ul>
  );
}

/** The last seven days as seven small rings: full when the goal (or the best day) was reached. */
export function WeekRings({ label, pick, goal, colour }: { label: string; pick: (d: Daily) => number | undefined; goal?: number | ((date: string) => number | undefined); colour: string }) {
  const { daily, today } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((date) => {
    const d = daily.find((x) => x.date === date);
    return { date, value: (d && pick(d)) || 0 };
  });
  const most = Math.max(1, ...days.map((d) => d.value));
  const top = (date: string) => (typeof goal === 'function' ? goal(date) : goal) ?? most;
  return (
    <ul aria-label={`${label}, last 7 days`} className="mt-3 flex justify-between">
      {days.map((d) => (
        <li key={d.date} aria-label={`${fmtDate(d.date, { weekday: 'long' })}: ${d.value.toLocaleString('en-GB')}`} className="flex flex-col items-center gap-1">
          <Ring share={d.value / top(d.date)} colour={colour} size="h-8 w-8" width={14} />
          <span aria-hidden className={`text-xs ${d.date === today ? 'font-bold text-ink' : 'text-muted'}`}>{fmtDate(d.date, { weekday: 'narrow' })}</span>
        </li>
      ))}
    </ul>
  );
}
