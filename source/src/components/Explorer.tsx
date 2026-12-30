import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useApp } from '../data';
import { guard } from '../engine/targets';
import { addDays, fmtDate } from '../engine/dates';
import { exploreRows, GROUPS, MOST, showValue, type Group, type Metric, type Row } from '../engine/explore';
import { Chip, Field, Segmented } from './ui';

const COLOURS = ['var(--color-s1)', 'var(--color-s2)', 'var(--color-s3)'];
const RANGES = [{ value: 7, label: 'W' }, { value: 30, label: 'M' }, { value: 91, label: '3M' }, { value: 365, label: 'Y' }, { value: 0, label: 'All' }] as const;
const FIRST: Record<Group['key'], string[]> = { body: ['weightKg', 'bodyFatPct', 'leanMassKg'], recovery: ['hrv', 'sleepMin', 'rhr'], training: ['minutes', 'intensity'], nutrition: ['kcal', 'protein'] };
/** Room the plot leaves for the axis on the left and the margin on the right, so a finger maps to the right day. */
const AXIS = 44, EDGE = 10;

/** A full-screen view for reading trends and laying up to three related ones against each other. */
export default function Explorer({ start, onClose }: { start: Group['key']; onClose: () => void }) {
  const { daily, scans, state, today } = useApp();
  const [groupKey, setGroup] = useState(start);
  const [picked, setPicked] = useState(FIRST[start]);
  const [range, setRange] = useState<0 | 7 | 30 | 91 | 365>(30);
  const [mode, setMode] = useState<'apart' | 'together'>('apart');
  const [at, setAt] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  const group = GROUPS.find((g) => g.key === groupKey)!;
  // Energy figures stay out of sight for anyone calorie figures are hidden from.
  const hidden = state.profile && guard(state.profile).hideNumbers ? ['activeKcal', 'burnKcal'] : [];
  // Colour follows the order they were picked in, and stays with a measure while others are switched.
  const shown = picked.map((k) => group.metrics.find((m) => m.key === k)).filter((m): m is Metric => !!m);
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
              {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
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
                : shown.map((m, i) => <Plot key={m.key} rows={rows} at={chosen.date} metrics={[m]} colours={[COLOURS[i]]} />)}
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
    const part = (e.clientX - r.left - AXIS) / Math.max(1, r.width - AXIS - EDGE);
    onPick(rows[Math.round(Math.max(0, Math.min(1, part)) * (rows.length - 1))].date);
  };
  return (
    <div data-testid="scrub" className="flex min-h-0 flex-1 touch-none flex-col overflow-y-auto select-none" onPointerDown={pick} onPointerMove={(e) => (e.pointerType === 'mouse' && !e.buttons ? undefined : pick(e))}>
      {children}
    </div>
  );
}

function Plot({ rows, metrics, colours, at, scaled }: { rows: Row[]; metrics: Metric[]; colours: string[]; at: string; scaled?: boolean }) {
  const m = metrics[0];
  const few = rows.filter((r) => r[m.key] != null).length <= 35;
  const empty = !scaled && !rows.some((r) => r[m.key] != null);
  return (
    <div className="relative min-h-20 flex-1">
      {!scaled && <p className="pointer-events-none absolute top-0 left-12 z-10 text-xs font-semibold text-muted">{m.label}{empty && ': nothing recorded in this range'}</p>}
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 18, right: EDGE, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-line)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d, { day: 'numeric', month: 'short' })} stroke="var(--color-muted)" fontSize={11} minTickGap={40} tickLine={false} />
          <YAxis width={AXIS} domain={scaled ? [-5, 105] : ['auto', 'auto']} tick={scaled ? false : undefined} stroke="var(--color-muted)" fontSize={11} tickLine={false} axisLine={false}
            tickFormatter={(n) => (m.unit === 'h' ? `${Math.round(n * 10) / 10}h` : String(Math.round(n * 10) / 10))} />
          <ReferenceLine x={at} stroke="var(--color-ink)" strokeOpacity={0.6} />
          {metrics.map((x, i) => <Line key={x.key} dataKey={scaled ? `${x.key}:scaled` : x.key} stroke={colours[i]} strokeWidth={2} dot={few ? { r: 2.5, fill: colours[i], stroke: 'none' } : false} connectNulls isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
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
