// One graph that tells the story of any measure: a smooth line, its high and low days, and a chooser from the bottom.
import { useId, useState, type PointerEvent } from 'react';
import { useApp } from '../data';
import { addDays, diffDays, fmtDate, fmtSleep } from '../engine/dates';
import { guard } from '../engine/targets';
import { story } from '../engine/story';
import type { Point } from '../engine/trends';
import type { Daily, Scan } from '../types';
import { Sheet } from './Info';

interface Metric {
  key: string;
  group: 'Sleep' | 'Recovery' | 'Training' | 'Body';
  name: string;
  unit: string;
  colour: string;
  points: Point[];
  format: (n: number) => string;
  /** Which end of the range is the good one, where there is one. */
  best?: 'high' | 'low';
}

const whole = (n: number) => Math.round(n).toLocaleString('en-GB');
const tenth = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

function metrics(daily: Daily[], scans: Scan[], hidden: boolean): Metric[] {
  const from = (pick: (d: Daily) => number | undefined) => daily.flatMap((d) => { const value = pick(d); return value ? [{ date: d.date, value }] : []; });
  const body = (pick: (s: Scan) => number | undefined) => scans.filter((s) => s.device === 'Hume').flatMap((s) => { const value = pick(s); return value == null ? [] : [{ date: s.date, value }]; });
  const list: Metric[] = [
    { key: 'sleep', group: 'Sleep', name: 'Time asleep', unit: '', colour: 'var(--color-body)', points: from((d) => d.sleepMin), format: (n) => fmtSleep(Math.round(n)), best: 'high' },
    { key: 'deep', group: 'Sleep', name: 'Deep sleep', unit: 'min', colour: 'var(--color-stage-deep)', points: from((d) => d.deepSleepMin), format: whole, best: 'high' },
    { key: 'hrv', group: 'Recovery', name: 'Heart rate variability', unit: 'ms', colour: 'var(--color-good)', points: from((d) => d.hrv), format: whole, best: 'high' },
    { key: 'rhr', group: 'Recovery', name: 'Resting heart rate', unit: 'bpm', colour: 'var(--color-protein)', points: from((d) => d.rhr), format: whole, best: 'low' },
    { key: 'minutes', group: 'Training', name: 'Training time', unit: 'min', colour: 'var(--color-train)', points: from((d) => d.workout?.reduce((n, e) => n + (e.minutes ?? 0), 0)), format: whole, best: 'high' },
    { key: 'steps', group: 'Training', name: 'Steps', unit: 'steps', colour: 'var(--color-accent2)', points: from((d) => d.steps), format: whole, best: 'high' },
    ...(hidden ? [] : [{ key: 'burn', group: 'Training', name: 'Energy burned', unit: 'kcal', colour: 'var(--color-food)', points: from((d) => d.burnKcal), format: whole } as Metric]),
    { key: 'weight', group: 'Body', name: 'Weight', unit: 'kg', colour: 'var(--color-water)', points: body((s) => s.weightKg), format: tenth },
    { key: 'fat', group: 'Body', name: 'Body fat', unit: '%', colour: 'var(--color-fat)', points: body((s) => s.bodyFatPct), format: tenth },
    { key: 'lean', group: 'Body', name: 'Lean mass', unit: 'kg', colour: 'var(--color-carbs)', points: body((s) => s.leanMassKg), format: tenth },
    { key: 'wet', group: 'Body', name: 'Body water', unit: '%', colour: 'var(--color-water)', points: body((s) => s.bodyWaterPct), format: tenth },
  ];
  return list.filter((m) => m.points.length && !(hidden && m.group === 'Body')).map((m) => ({ ...m, points: m.points.sort((a, b) => a.date.localeCompare(b.date)) }));
}

// Room is left above and below the line, so the High and Low labels sit clear of their points.
const W = 340, H = 196, L = 8, R = 8, TOP = 40, BOTTOM = 156;

function Graph({ metric, points, from, to, at, onAt }: { metric: Metric; points: Point[]; from: string; to: string; at: number | null; onAt: (i: number | null) => void }) {
  const fill = useId();
  const told = story(points)!;
  const span = diffDays(to, from);
  const low = points[told.low].value, high = points[told.high].value;
  const x = (date: string) => (span ? L + (diffDays(date, from) / span) * (W - L - R) : W / 2);
  const y = (v: number) => (told.flat ? (TOP + BOTTOM) / 2 : TOP + ((high - v) / (high - low)) * (BOTTOM - TOP));
  const line = points.map((p, i) => {
    if (!i) return `M${x(p.date)} ${y(p.value)}`;
    const q = points[i - 1], half = (x(p.date) - x(q.date)) / 2;
    return `C${x(q.date) + half} ${y(q.value)} ${x(p.date) - half} ${y(p.value)} ${x(p.date)} ${y(p.value)}`;
  }).join(' ');
  const scrub = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let near = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(points[near].date) - px)) near = i; });
    onAt(near);
  };
  const marked = points[at ?? points.length - 1];
  return (
    <svg role="img" aria-label={`${metric.name}: ${points.length} readings, from ${metric.format(low)} to ${metric.format(high)} ${metric.unit}`} viewBox={`0 0 ${W} ${H}`} className="mt-2 block w-full touch-pan-y select-none" data-no-pull
      onPointerDown={scrub} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'mouse') scrub(e); }} onPointerLeave={() => onAt(null)}>
      <defs><linearGradient id={fill} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: metric.colour, stopOpacity: 0.45 }} /><stop offset="1" style={{ stopColor: metric.colour, stopOpacity: 0 }} /></linearGradient></defs>
      {points.length > 1 && <path d={`${line} L${x(points.at(-1)!.date)} ${H - 4} L${x(points[0].date)} ${H - 4}Z`} fill={`url(#${fill})`} />}
      {points.length > 1 && <path d={line} fill="none" style={{ stroke: metric.colour }} strokeWidth="3" strokeLinecap="round" />}
      {at != null && <line x1={x(marked.date)} x2={x(marked.date)} y1={TOP - 12} y2={H - 4} stroke="var(--color-muted)" />}
      <circle cx={x(marked.date)} cy={y(marked.value)} r="5" style={{ fill: metric.colour }} stroke="var(--color-surface)" strokeWidth="2" />
      {!told.flat && ([[told.high, 'High', -16], [told.low, 'Low', 27]] as const).map(([i, word, dy]) => {
        const px = x(points[i].date);
        return (
          <g key={word}>
            <circle cx={px} cy={y(points[i].value)} r="5" style={{ fill: 'var(--color-surface)', stroke: metric.colour }} strokeWidth="3" />
            <text x={px} y={y(points[i].value) + dy} textAnchor={px < 50 ? 'start' : px > W - 50 ? 'end' : 'middle'} fontSize="12" fontWeight="700" style={{ fill: 'var(--color-muted)' }}>{word} {metric.format(points[i].value)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function StoryCard({ from, to }: { from: string; to: string }) {
  const { daily, scans, state, today } = useApp();
  const list = metrics(daily, scans, !!state.profile && guard(state.profile).hideNumbers);
  const [key, setKey] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const inRange = (m: Metric) => m.points.filter((p) => p.date >= from && p.date <= to);
  const metric = list.find((m) => m.key === key) ?? list.find((m) => inRange(m).length) ?? list[0];
  if (!metric) return null;
  const points = inRange(metric);
  const told = story(points);
  const shown = points[at != null && at < points.length ? at : points.length - 1];
  const end = to > today ? today : to;
  const stats = told ? [
    ['Average', metric.format(told.average)],
    // A change in time asleep reads in minutes, not as a clock time.
    ['Change', told.change == null ? '–' : `${told.change < 0 ? '−' : '+'}${metric.key === 'sleep' ? `${whole(Math.abs(told.change))} min` : metric.format(Math.abs(told.change))}`],
    [metric.best ? 'Best' : 'Highest', metric.format(points[metric.best === 'low' ? told.low : told.high].value)],
  ] : [];
  return (
    <section data-find="story" aria-label="Trend story" className="card rounded-2xl border border-line bg-surface p-4">
      <button type="button" aria-haspopup="dialog" onClick={() => setChoosing(true)} className="-mt-2 flex min-h-11 items-center gap-1.5 text-lg font-extrabold">{metric.name} <span aria-hidden className="text-muted">▾</span></button>
      {shown ? (
        <>
          <p aria-live="polite"><span className="text-4xl font-extrabold tracking-tight tabular-nums">{metric.format(shown.value)}</span> <span className="text-sm text-muted">{metric.unit}</span><span className="block text-sm text-muted">{fmtDate(shown.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span></p>
          <Graph metric={metric} points={points} from={from} to={end < from ? from : end} at={at != null && at < points.length ? at : null} onAt={setAt} />
          <div className="flex justify-between text-xs text-muted"><span>{fmtDate(from, { day: 'numeric', month: 'short' })}</span><span>{fmtDate(end < from ? addDays(from, 1) : end, { day: 'numeric', month: 'short' })}</span></div>
          <dl className="mt-3 flex gap-2 text-center">
            {stats.map(([label, value]) => <div key={label} className="flex min-w-0 flex-1 flex-col-reverse rounded-2xl bg-raised p-2"><dt className="text-xs text-muted">{label}</dt><dd className="text-base font-bold tabular-nums">{value}</dd></div>)}
          </dl>
        </>
      ) : <p className="py-6 text-sm text-muted">Nothing recorded in this period. Try a longer range, or an earlier one.</p>}
      {choosing && (
        <Sheet title="Chart metric" onClose={() => setChoosing(false)}>
          {[...new Set(list.map((m) => m.group))].map((group) => (
            <div key={group}>
              <h3 className="text-xs font-bold text-muted uppercase">{group}</h3>
              <ul>
                {list.filter((m) => m.group === group).map((m) => (
                  <li key={m.key} className="border-b border-line">
                    <button type="button" aria-pressed={m.key === metric.key} onClick={() => { setKey(m.key); setAt(null); setChoosing(false); }} className="flex min-h-12 w-full items-center gap-3 text-left">
                      <span aria-hidden className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: m.colour }} />
                      <span className="flex-1 font-semibold">{m.name}</span>
                      {m.key === metric.key && <span aria-hidden className="font-bold text-volt">✓</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Sheet>
      )}
    </section>
  );
}
