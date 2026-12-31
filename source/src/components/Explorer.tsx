import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Area, ComposedChart, ReferenceDot, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useApp } from '../data';
import { hidesNumbers } from '../engine/targets';
import { addDays, fmtDate } from '../engine/dates';
import { story } from '../engine/story';
import { exploreRows, GROUPS, MOST, showValue, type Group, type Metric, type Row } from '../engine/explore';
import { Chip, Field, Segmented } from './ui';

const COLOURS = ['var(--color-s1)', 'var(--color-s2)', 'var(--color-s3)'];
const RANGES = [{ value: 7, label: 'W' }, { value: 30, label: 'M' }, { value: 91, label: '3M' }, { value: 365, label: 'Y' }, { value: 0, label: 'All' }] as const;
const FIRST: Record<Group['key'], string[]> = { body: ['weightKg', 'bodyFatPct', 'leanMassKg'], recovery: ['hrv', 'sleepMin', 'rhr'], training: ['minutes', 'intensity'], nutrition: ['kcal', 'protein'] };
/** The margin the plot leaves at each side, so a finger maps to the right day. */
const EDGE = 14;

/** A full-screen view for reading trends and laying up to three related ones against each other. */
export default function Explorer({ start, onClose }: { start: Group['key']; onClose: () => void }) {
  const { daily, scans, state, today } = useApp();
  // The body group is not offered to anyone figures are hidden from.
  const first0 = start === 'body' && hidesNumbers(state.profile) ? 'recovery' : start;
  const [groupKey, setGroup] = useState<Group['key']>(first0);
  const [picked, setPicked] = useState(FIRST[first0]);
  const [range, setRange] = useState<0 | 7 | 30 | 91 | 365>(30);
  const [mode, setMode] = useState<'apart' | 'together'>('apart');
  const [at, setAt] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  const group = GROUPS.find((g) => g.key === groupKey)!;
  // Energy figures stay out of sight for anyone calorie figures are hidden from.
  const calm = hidesNumbers(state.profile);
  const hidden = calm ? ['activeKcal', 'burnKcal', 'kcal', 'protein', 'sugar', 'fibre'] : [];
  const groups = GROUPS.filter((g) => !(calm && g.key === 'body'));
  // Colour follows the order they were picked in, and stays with a measure while others are switched.
  const shown = picked.filter((k) => !hidden.includes(k)).map((k) => group.metrics.find((m) => m.key === k)).filter((m): m is Metric => !!m);
  const first = [state.programmeStart, ...scans.map((s) => s.date), ...daily.map((d) => d.date)].sort()[0];
  const rows = exploreRows(shown, daily, scans, range ? addDays(today, -(range - 1)) : first, today);
  const chosen = rows.find((r) => r.date === at) ?? [...rows].reverse().find((r) => shown.some((m) => r[m.key] != null)) ?? rows[rows.length - 1];

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => setHint(false), 7000);
    return () => {
      removeEventListener('keydown', key);
      clearTimeout(timer);
      document.body.style.overflow = '';
      screen.orientation?.unlock?.();
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      opener?.focus();
    };
  }, []);

  /** Where the phone allows it (mostly Android), turns the screen for you. Otherwise the hint asks you to. */
  const sideways = async () => {
    try {
      await box.current?.requestFullscreen();
      await (screen.orientation as ScreenOrientation & { lock: (o: string) => Promise<void> }).lock('landscape');
    } catch {
      setHint(true);
    }
  };

  const toggle = (key: string) => setPicked(picked.includes(key) ? picked.filter((k) => k !== key) : picked.length < MOST ? [...picked, key] : picked);
  const full = shown.length >= MOST;

  return createPortal(
    <div ref={box} role="dialog" aria-modal="true" aria-label="Compare trends" data-no-pull className="fixed inset-0 z-50 flex flex-col bg-bg pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-1">
        <h2 className="text-base font-bold">Compare trends</h2>
        <span className="flex items-center gap-2">
          <button type="button" onClick={() => void sideways()} className="min-h-11 rounded-full border border-line px-3 text-xs font-bold text-muted landscape:hidden">Turn sideways</button>
          <button ref={close} type="button" aria-label="Close full screen" onClick={onClose} className="h-11 w-11 rounded-full text-xl">✕</button>
        </span>
      </header>
      {hint && (
        <button type="button" onClick={() => setHint(false)} className="flex items-center justify-center gap-3 border-b border-line bg-raised px-3 py-2 text-xs font-semibold landscape:hidden">
          <svg aria-hidden viewBox="0 0 32 32" className="turn-hint h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="10" y="4" width="12" height="24" rx="3" /><path d="M15 24h2" /></svg>
          Rotate your device for a wider view
        </button>
      )}
      <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
        <div className="max-h-[42%] flex-none space-y-2 overflow-y-auto p-3 landscape:max-h-none landscape:w-64 landscape:border-r landscape:border-line">
          <Field label="Category">
            <select value={groupKey} onChange={(e) => { const next = e.target.value as Group['key']; setGroup(next); setPicked(FIRST[next]); }}>
              {groups.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
            </select>
          </Field>
          <p className="text-xs text-muted">Choose up to {MOST}. {full && 'Switch one off to pick another.'}</p>
          <div className="flex flex-wrap gap-2">
            {group.metrics.filter((m) => !hidden.includes(m.key)).map((m) => <Chip key={m.key} on={picked.includes(m.key)} onClick={() => toggle(m.key)}>{m.label}</Chip>)}
          </div>
          <Segmented label="Date range" options={RANGES} value={range} onChange={setRange} />
          <Segmented label="Layout" options={[{ value: 'apart', label: 'Stacked' }, { value: 'together', label: 'Overlaid' }]} value={mode} onChange={setMode} />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 pb-2">
          {!shown.length ? <p className="p-4 text-sm text-muted">Switch on a measure to draw it.</p> : <>
            <div aria-live="polite" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 text-sm">
              <strong>{fmtDate(chosen.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
              {shown.map((m, i) => (
                <span key={m.key} className="flex items-center gap-1.5">
                  <span aria-hidden className="h-2 w-3 rounded-sm" style={{ background: COLOURS[i] }} />
                  <span className="text-muted">{m.label}</span>
                  <strong>{chosen[m.key] == null ? '–' : showValue(m, chosen[m.key] as number)}</strong>
                </span>
              ))}
            </div>
            <Scrub rows={rows} onPick={setAt}>
              {mode === 'together'
                ? <Plot rows={rows} at={chosen.date} metrics={shown} colours={COLOURS} scaled />
                : shown.map((m, i) => <Plot key={m.key} rows={rows} at={chosen.date} metrics={[m]} colours={[COLOURS[i]]} dates={i === shown.length - 1} />)}
            </Scrub>
            <p className="text-xs text-muted">{mode === 'together' ? 'Each line is stretched to its own highest and lowest, to compare shape. Read the figures above.' : 'Drag across the graphs to read a day.'}</p>
          </>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Drag or tap anywhere over the graphs to choose a day. */
function Scrub({ rows, onPick, children }: { rows: Row[]; onPick: (date: string) => void; children: React.ReactNode }) {
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - r.left - EDGE) / Math.max(1, r.width - 2 * EDGE);
    onPick(rows[Math.round(Math.max(0, Math.min(1, part)) * (rows.length - 1))].date);
  };
  return (
    <div data-testid="scrub" className="flex min-h-0 flex-1 touch-none flex-col overflow-y-auto select-none" onPointerDown={pick} onPointerMove={(e) => (e.pointerType === 'mouse' && !e.buttons ? undefined : pick(e))}>
      {children}
    </div>
  );
}

/** The same look as the story graph on Trends: a smooth line, a soft fill, and the high and low days named. */
function Plot({ rows, metrics, colours, at, scaled, dates = true }: { rows: Row[]; metrics: Metric[]; colours: string[]; at: string; scaled?: boolean; dates?: boolean }) {
  const id = useId();
  const m = metrics[0];
  const points = rows.flatMap((r) => (typeof r[m.key] === 'number' ? [{ date: r.date, value: r[m.key] as number }] : []));
  const told = story(points);
  const chosen = rows.find((r) => r.date === at);
  // Labels near either side start or end at their point, so they stay on the screen.
  const anchor = (date: string) => { const part = rows.findIndex((r) => r.date === date) / Math.max(1, rows.length - 1); return part < 0.18 ? 'start' : part > 0.82 ? 'end' : 'middle'; };
  return (
    <div className={`relative flex flex-1 flex-col ${dates ? 'min-h-32' : 'min-h-24'}`}>
      {!scaled && <p className="px-3.5 text-sm font-bold">{m.label}{!told && <span className="font-normal text-muted">: nothing recorded in this range</span>}</p>}
      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 4, right: EDGE, bottom: 0, left: EDGE }}>
            <defs>
              {metrics.map((x, i) => <linearGradient key={x.key} id={`${id}${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: colours[i], stopOpacity: scaled ? 0.2 : 0.45 }} /><stop offset="1" style={{ stopColor: colours[i], stopOpacity: 0 }} /></linearGradient>)}
            </defs>
            <XAxis dataKey="date" hide={!dates} tickFormatter={(d) => fmtDate(d, { day: 'numeric', month: 'short' })} stroke="var(--color-muted)" fontSize={11} minTickGap={40} tickLine={false} axisLine={false} />
            {/* Room above and below the line for the two labels. */}
            <YAxis hide domain={scaled ? [0, 100] : ['dataMin', 'dataMax']} padding={{ top: 20, bottom: 20 }} />
            <ReferenceLine x={at} stroke="var(--color-muted)" />
            {metrics.map((x, i) => <Area key={x.key} type="monotone" dataKey={scaled ? `${x.key}:scaled` : x.key} stroke={colours[i]} strokeWidth={3} fill={`url(#${id}${i})`} baseValue="dataMin" dot={points.length === 1 ? { r: 5, fill: colours[i] } : false} activeDot={false} connectNulls isAnimationActive={false} />)}
            {!scaled && told && !told.flat && ([[told.high, 'High', -13], [told.low, 'Low', 17]] as const).map(([n, word, dy]) => (
              <ReferenceDot key={word} x={points[n].date} y={points[n].value} r={5} fill="var(--color-bg)" stroke={colours[0]} strokeWidth={3}
                label={({ viewBox }: any) => <text x={viewBox.x + viewBox.width / 2} y={viewBox.y + viewBox.height / 2 + dy} textAnchor={anchor(points[n].date)} dominantBaseline="middle" fontSize={12} fontWeight={700} fill="var(--color-muted)">{word} {showValue(m, points[n].value)}</text>} />
            ))}
            {!scaled && chosen && typeof chosen[m.key] === 'number' && <ReferenceDot x={at} y={chosen[m.key] as number} r={5} fill={colours[0]} stroke="var(--color-bg)" strokeWidth={2} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ExpandButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="-m-2 flex h-11 w-11 items-center justify-center rounded-full text-muted">
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
    </button>
  );
}
