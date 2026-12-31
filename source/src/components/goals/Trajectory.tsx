// Weight so far, and the planned line on to the target. Drag along it to read any day.
import { useId, useState, type PointerEvent } from 'react';
import { addDays, diffDays, fmtDate } from '../../engine/dates';
import type { Journey } from '../../engine/journey';

const W = 320, H = 150, L = 4, R = 10, T = 14, B = 8;

export default function Trajectory({ road, today, mark, onMark }: { road: Journey; today: string; mark: number; onMark: (i: number) => void }) {
  const fill = useId();
  const [at, setAt] = useState<string | null>(null);
  const history = road.history.filter((p) => p.date > addDays(today, -90));
  const from = history[0]?.date ?? today;
  const to = road.eta > today ? road.eta : addDays(today, 7);
  const before = Math.max(1, diffDays(today, from)), after = Math.max(1, diffDays(to, today));
  // The weeks behind get a fair share of the width, however far off the target is.
  const now = history.length > 1 ? L + 0.42 * (W - L - R) : L;
  const values = [...history.map((p) => p.value), road.nowKg, road.targetKg];
  const low = Math.min(...values) - 0.5, high = Math.max(...values) + 0.5;
  const x = (date: string) => (date <= today ? L + (Math.max(0, diffDays(date, from)) / before) * (now - L) : now + (diffDays(date, today) / after) * (W - R - now));
  const y = (kg: number) => T + ((high - kg) / (high - low)) * (H - T - B);
  const line = history.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(p.value)}`).join(' ');
  const last = history.at(-1);

  // The planned weight on a day still to come, straight from today to the target.
  const planned = (date: string) => road.nowKg + (road.targetKg - road.nowKg) * Math.min(1, diffDays(date, today) / Math.max(1, diffDays(road.eta, today)));
  let point: { date: string; kg: number; kind: string } | null = null;
  if (at && at > today) point = { date: at, kg: planned(at), kind: 'planned' };
  else if (at && history.length) {
    const near = [...history].sort((a, b) => Math.abs(diffDays(a.date, at)) - Math.abs(diffDays(b.date, at)))[0];
    point = { date: near.date, kg: near.value, kind: 'weighed' };
  }

  const scrub = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = Math.max(L, Math.min(W - R, ((e.clientX - box.left) / box.width) * W));
    setAt(px <= now && now > L ? addDays(from, Math.round(((px - L) / (now - L)) * before)) : addDays(today, Math.round(((px - now) / (W - R - now)) * after)));
  };

  return (
    <figure>
      <p aria-live="polite" className="min-h-5 text-sm tabular-nums">
        {point ? <><strong>{point.kg.toFixed(1)} kg</strong> <span className="text-muted">{point.kind === 'planned' ? 'planned for' : 'on'} {fmtDate(point.date, { day: 'numeric', month: 'short' })}</span></> : <span className="text-xs text-muted">Drag along the line to read any day. Tap a flag for its date.</span>}
      </p>
      <svg role="img" aria-label={`Weight from ${history[0]?.value ?? road.startKg} to ${road.nowKg} kg, with a planned line to ${road.targetKg} kg by ${fmtDate(road.eta)}`}
        viewBox={`0 0 ${W} ${H}`} className="mt-1 block w-full touch-pan-y select-none" data-no-pull
        onPointerDown={scrub} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'mouse') scrub(e); }} onPointerLeave={() => setAt(null)}>
        <defs><linearGradient id={fill} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--color-body)', stopOpacity: 0.4 }} /><stop offset="1" style={{ stopColor: 'var(--color-body)', stopOpacity: 0 }} /></linearGradient></defs>
        {history.length > 1 && <line x1={now} x2={now} y1={T - 8} y2={H - B} stroke="var(--color-line)" strokeWidth="1" />}
        {history.length > 1 && <path d={`${line} L${x(last!.date)} ${H - B} L${x(from)} ${H - B}Z`} fill={`url(#${fill})`} />}
        {history.length > 1 && <path d={line} fill="none" stroke="var(--color-body)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
        {road.status !== 'there' && <path d={`M${x(today)} ${y(road.nowKg)} L${x(road.eta)} ${y(road.targetKg)}`} fill="none" stroke="var(--color-volt)" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />}
        {road.marks.map((m, i) => {
          const px = x(m.reached ? history.find((p) => (p.value - m.kg) * (road.losing ? -1 : 1) >= 0)?.date ?? today : !m.date || m.date > to ? to : m.date);
          const py = y(m.kg);
          return (
            <g key={m.kg} onPointerDown={(e) => { e.stopPropagation(); onMark(i); }} className="cursor-pointer">
              <circle cx={px} cy={py} r="14" fill="transparent" />
              <circle cx={px} cy={py} r={i === mark ? 7 : 5} fill={m.reached ? 'var(--color-volt)' : 'var(--color-surface)'} stroke="var(--color-volt)" strokeWidth="2.5" />
            </g>
          );
        })}
        <circle cx={x(today)} cy={y(road.nowKg)} r="5" fill="var(--color-ink)" />
        {point && <><line x1={x(point.date)} x2={x(point.date)} y1={T - 8} y2={H - B} stroke="var(--color-muted)" strokeWidth="1" /><circle cx={x(point.date)} cy={y(point.kg)} r="4" fill="var(--color-ink)" /></>}
      </svg>
      <div className="flex justify-between text-xs text-muted"><span>{fmtDate(from, { day: 'numeric', month: 'short' })}</span>{history.length > 1 && <span className="font-bold text-ink">Today</span>}<span>Target {fmtDate(road.eta, { day: 'numeric', month: 'short', year: '2-digit' })}</span></div>
    </figure>
  );
}
