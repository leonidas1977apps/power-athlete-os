import { useState, type ReactNode } from 'react';
import { Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../data';
import { Button, Card, Segmented } from '../components/ui';
import Explorer, { ExpandButton } from '../components/Explorer';
import type { Group } from '../engine/explore';
import { ReportView } from '../components/Report';
import Journey from '../components/goals/Journey';
import StoryCard from '../components/StoryCard';
import { calibrationDelta, movingAverage, nextDayHrv, pearson, round, type Point } from '../engine/trends';
import { addDays, diffDays, fmtDate, fmtSleep } from '../engine/dates';
import { useSlide } from '../lib/motion';
import SleepNight from '../components/SleepNight';
import { periodFor, RANGE_OPTIONS, type Range } from '../engine/ranges';
import { STEPS } from '../engine/activity';
import { hidesNumbers } from '../engine/targets';
import { totals } from '../engine/food';

const BLUE = 'var(--color-s1)', ORANGE = 'var(--color-s2)', AQUA = 'var(--color-s3)', MUTED = 'var(--color-muted)', GRID = 'var(--color-line)', WARN = 'var(--color-warn)', INK = 'var(--color-ink)';
const LOADS = ['', 'L', 'M', 'H'];

type Row = { date: string; weight?: number; ma?: number; bio?: number; bf?: number; lean?: number; water?: number; hrv?: number; sleep?: number; load?: number; steps?: number; resting?: number; active?: number; deep?: number; rem?: number; rest?: number };
type Column = { key: keyof Row; label: string; format?: (n: number) => string };

export default function Trends() {
  const { scans, daily, athlete, protocol, state, today } = useApp();
  const extras = state.extras !== false;
  const hasBody = !hidesNumbers(state.profile) && scans.some((s) => s.bodyFatPct != null || s.leanMassKg != null || s.bodyWaterPct != null);
  const hasRecovery = daily.some((d) => d.hrv != null || d.sleepMin != null || (d.intensity && d.intensity !== 'none'));
  const hasBoth = scans.some((s) => s.device === 'BioAge');
  const [range, setRange] = useState<Range>('M');
  // How many whole periods before the latest one is showing.
  const [back, setBack] = useState(0);
  // After an eating disorder history, weight, body and calorie figures are all left out.
  const figures = !hidesNumbers(state.profile);
  const showCalories = figures;
  const [view, setView] = useState<'charts' | 'reports'>('charts');
  const [expanded, setExpanded] = useState<Group['key'] | null>(null);
  const slide = useSlide(view === 'charts' ? 0 : 1);
  const expand = (key: Group['key'], what: string) => <ExpandButton label={`Open ${what} full screen`} onClick={() => setExpanded(key)} />;

  const firstData = [state.programmeStart, ...scans.map((s) => s.date), ...daily.map((d) => d.date)].sort()[0];
  const period = periodFor(range, today, back, firstData);
  const { from, to } = period;
  const hume = new Map(scans.filter((s) => s.device === 'Hume').map((s) => [s.date, s]));
  const bio = new Map(scans.filter((s) => s.device === 'BioAge').map((s) => [s.date, s]));
  const logs = new Map(daily.map((d) => [d.date, d]));
  const series: Point[] = [...hume.values()].filter((s) => s.weightKg != null).map((s) => ({ date: s.date, value: s.weightKg! }));
  const noWeights = !scans.some((s) => s.weightKg != null);

  const rows: Row[] = Array.from({ length: Math.max(1, diffDays(to, from) + 1) }, (_, i) => {
    const date = addDays(from, i);
    const h = hume.get(date);
    const d = logs.get(date);
    const ma = movingAverage(series, date);
    return {
      date,
      weight: h?.weightKg ?? (noWeights && date === state.programmeStart && athlete.baselineWeightKg ? athlete.baselineWeightKg : undefined),
      ma: ma == null ? undefined : round(ma, 2),
      bio: bio.get(date)?.weightKg,
      bf: h?.bodyFatPct, lean: h?.leanMassKg, water: h?.bodyWaterPct,
      hrv: d?.hrv,
      sleep: d?.sleepMin == null ? undefined : round(d.sleepMin / 60, 2),
      load: d?.intensity && d.intensity !== 'none' ? LOADS.indexOf(d.intensity) : undefined,
      steps: d?.steps,
      active: d?.activeKcal,
      resting: d?.burnKcal == null ? undefined : Math.max(0, d.burnKcal - (d.activeKcal ?? 0)),
      deep: hours(d?.deepSleepMin),
      rem: hours(d?.remSleepMin),
      // Whatever the night holds beyond deep and REM.
      rest: d?.sleepMin == null ? undefined : hours(Math.max(0, d.sleepMin - (d.deepSleepMin ?? 0) - (d.remSleepMin ?? 0))),
    };
  });

  const current = movingAverage(series, today);
  // Once the phase target is reached, the next job is getting out the bottom of the Gravity Well.
  const goal = athlete.target.weightKg;
  const band = athlete.gravityWell.highKg > 0;
  const phase = current == null || current > athlete.phaseTargetKg ? athlete.phaseTargetKg : band && current > athlete.gravityWell.lowKg ? athlete.gravityWell.lowKg : goal;
  const weights = rows.flatMap((r) => [r.weight, r.bio].filter((x): x is number => x != null));
  const marks = [...weights, ...(goal ? [goal] : [])];
  const yWeight: [number, number] = marks.length ? [Math.floor(Math.min(...marks) - 2), Math.ceil(Math.max(...marks, band ? athlete.gravityWell.highKg + 2 : 0) + 1)] : [50, 100];
  const hasSteps = rows.some((r) => r.steps != null);
  const hasBurn = showCalories && rows.some((r) => r.resting != null || r.active != null);
  const staged = rows.some((r) => r.deep != null || r.rem != null);
  const stepGoal = state.stepGoal ?? STEPS.suggested;
  const paired = rows.filter((r) => r.hrv != null && r.sleep != null).map((r) => [r.sleep!, r.hrv!] as [number, number]);
  const r = pearson(paired);

  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Trends</h1>
        <p className="text-sm text-muted">{!figures ? 'Sleep, recovery and training over time.' : extras ? 'Body composition from the Hume Pod; BioAge shown separately.' : 'Your weight over time, and anything else you log.'}</p>
      </header>
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 space-y-2 bg-bg px-4 py-2">
        <Segmented label="View" options={[{ value: 'charts', label: 'Charts' }, { value: 'reports', label: 'Reports' }]} value={view} onChange={setView} />
        {view === 'charts' && <Segmented label="Date range" options={RANGE_OPTIONS} value={range} onChange={(r) => { setRange(r); setBack(0); }} />}
      </div>
      <div ref={slide} className="space-y-4">
      {view === 'reports' ? <ReportView /> : <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-bold" aria-live="polite">{period.label}</p>
        {range !== 'All' && (
          <span className="flex gap-2">
            {back > 0 && <button type="button" onClick={() => setBack(0)} className="h-11 rounded-full bg-raised px-4 text-sm font-bold">Latest</button>}
            <button type="button" aria-label="Earlier" disabled={!period.earlier} onClick={() => setBack(back + 1)} className="h-11 w-11 rounded-full bg-raised text-lg disabled:opacity-30">‹</button>
            <button type="button" aria-label="Later" disabled={!back} onClick={() => setBack(back - 1)} className="h-11 w-11 rounded-full bg-raised text-lg disabled:opacity-30">›</button>
          </span>
        )}
      </div>
      {range !== 'D' && <StoryCard from={from} to={to} />}
      <Button className="w-full" onClick={() => setExpanded('recovery')}>Compare trends full screen</Button>
      {expanded && <Explorer start={expanded} onClose={() => setExpanded(null)} />}

      {range === 'D' ? <><DayCard date={to} calories={showCalories} /><SleepNight from={to} to={to} /></> : <>
      {figures && <Card title={band ? 'Weight and the Gravity Well' : 'Weight'} info="weightChart" right={expand('body', 'weight')}>
        <p className="mb-2 text-sm">
          {current == null
            ? 'Log your weight under Log to start the line.'
            : <>7-day average <strong className="text-lg">{current.toFixed(1)} kg</strong>{goal > 0 && <> · {phase !== goal && `next step ${phase} kg · `}goal {goal} kg</>}</>}
        </p>
        <Legend items={[[BLUE, '7-day average'], [INK, 'Daily'], ...(hasBoth ? [[ORANGE, 'BioAge'] as [string, string]] : []), ...(band ? [[WARN, `Gravity Well ${athlete.gravityWell.lowKg} to ${athlete.gravityWell.highKg} kg`] as [string, string]] : [])]} />
        <Chart rows={rows} height={280} domain={yWeight} unit=" kg">
          {band && <ReferenceArea y1={athlete.gravityWell.lowKg} y2={athlete.gravityWell.highKg} fill={WARN} fillOpacity={0.16} />}
          {goal > 0 && phase !== goal && <ReferenceLine y={phase} stroke={INK} strokeDasharray="6 4" label={refLabel(`Next ${phase}`)} />}
          {goal > 0 && <ReferenceLine y={goal} stroke="var(--color-volt)" label={refLabel(`Goal ${goal}`)} />}
          <Line dataKey="weight" name="Hume daily" stroke="none" dot={{ r: rows.length > 40 ? 1.5 : 3, fill: INK, stroke: 'none' }} isAnimationActive={false} />
          <Line dataKey="ma" name="7-day average" stroke={BLUE} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          <Line dataKey="bio" name="BioAge" stroke="none" dot={{ r: 5, fill: ORANGE, stroke: 'var(--color-surface)', strokeWidth: 2 }} isAnimationActive={false} />
        </Chart>
        <DataTable rows={rows} columns={[{ key: 'weight', label: 'Hume kg' }, { key: 'ma', label: '7-day' }, { key: 'bio', label: 'BioAge kg' }]} />
      </Card>}

      {hasBody && <Card title="Body composition and hydration" info="compositionChart" right={expand('body', 'body composition')}>
        <Panel title={athlete.target.bodyFatPct ? `Body fat % (goal ${athlete.target.bodyFatPct}%)` : 'Body fat %'}>
          <Chart rows={rows} syncId="body" domain={[(min: number) => Math.floor(Math.min(min, athlete.target.bodyFatPct || min) - 1), (max: number) => Math.ceil(Math.max(max, athlete.target.bodyFatPct ? athlete.target.bodyFatPct + 5 : max) + 1)]} unit="%">
            {athlete.target.bodyFatPct > 0 && <ReferenceLine y={athlete.target.bodyFatPct} stroke="var(--color-volt)" />}
            <Line dataKey="bf" name="Body fat" stroke={BLUE} strokeWidth={2} dot={rows.length > 40 ? false : { r: 2 }} connectNulls isAnimationActive={false} />
          </Chart>
        </Panel>
        <Panel title={athlete.target.leanMassFloorKg ? `Lean mass kg (protect ${athlete.target.leanMassFloorKg}+)` : 'Lean mass kg'}>
          <Chart rows={rows} syncId="body" domain={[(min: number) => Math.floor(Math.min(min, athlete.target.leanMassFloorKg || min) - 1), (max: number) => Math.ceil(Math.max(max, athlete.target.leanMassFloorKg ? athlete.target.leanMassFloorKg + 4 : max) + 1)]} unit=" kg">
            {athlete.target.leanMassFloorKg > 0 && <ReferenceLine y={athlete.target.leanMassFloorKg} stroke={MUTED} strokeDasharray="6 4" />}
            <Line dataKey="lean" name="Lean mass" stroke={AQUA} strokeWidth={2} dot={rows.length > 40 ? false : { r: 2 }} connectNulls isAnimationActive={false} />
          </Chart>
        </Panel>
        <Panel title={athlete.hydration.alertBelowPct ? `Body water % (alert below ${athlete.hydration.alertBelowPct}, optimal ${athlete.hydration.optimalLowPct} to ${athlete.hydration.optimalHighPct})` : 'Body water %'}>
          <Chart rows={rows} syncId="body" domain={[(min: number) => Math.floor(Math.min(min, athlete.hydration.alertBelowPct || min) - 1), (max: number) => Math.ceil(Math.max(max, athlete.hydration.optimalHighPct || max) + 1)]} unit="%">
            {athlete.hydration.optimalHighPct > 0 && <ReferenceArea y1={athlete.hydration.optimalLowPct} y2={athlete.hydration.optimalHighPct} fill="var(--color-good)" fillOpacity={0.16} />}
            {athlete.hydration.alertBelowPct > 0 && <ReferenceLine y={athlete.hydration.alertBelowPct} stroke={WARN} strokeDasharray="4 3" />}
            <Line dataKey="water" name="Body water" stroke={ORANGE} strokeWidth={2} dot={rows.length > 40 ? false : { r: 2 }} connectNulls isAnimationActive={false} />
          </Chart>
        </Panel>
        <DataTable rows={rows} columns={[{ key: 'bf', label: 'BF %' }, { key: 'lean', label: 'Lean kg' }, { key: 'water', label: 'Water %' }]} />
      </Card>}

      {(hasSteps || hasBurn) && <Card title="Steps and energy">
        {hasSteps && <Panel title={`Steps (goal ${stepGoal.toLocaleString('en-GB')})`}>
          <Chart rows={rows} syncId="activity" domain={[0, (max: number) => Math.ceil(Math.max(max, stepGoal) / 1000) * 1000]} format={(n) => Math.round(n).toLocaleString('en-GB')} tick={(n) => (n >= 1000 ? `${n / 1000}k` : String(n))}>
            <ReferenceLine y={stepGoal} stroke="var(--color-volt)" strokeDasharray="4 3" />
            <Bar dataKey="steps" name="Steps" fill="var(--color-accent2)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </Chart>
        </Panel>}
        {hasBurn && <Panel title="Energy burned, kcal">
          <Legend items={[['var(--color-body)', 'Resting'], ['var(--color-train)', 'Active']]} />
          <Chart rows={rows} syncId="activity" domain={[0, 'auto']} format={(n) => `${Math.round(n).toLocaleString('en-GB')} kcal`} tick={(n) => (n >= 1000 ? `${n / 1000}k` : String(n))}>
            <Bar dataKey="resting" name="Resting" stackId="burn" fill="var(--color-body)" maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="active" name="Active" stackId="burn" fill="var(--color-train)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </Chart>
        </Panel>}
        <DataTable rows={rows} columns={[{ key: 'steps', label: 'Steps' }, ...(showCalories ? [{ key: 'resting', label: 'Resting' }, { key: 'active', label: 'Active' }] as Column[] : [])]} />
      </Card>}

      <SleepNight from={from} to={to} />

      {hasRecovery && <Card title="Sleep, recovery and training" info="recoveryChart" right={expand('recovery', 'recovery')}>
        <Panel title={`HRV ms (green ${protocol.readiness.greenHrvMs}+, red under ${protocol.readiness.redHrvBelowMs})`}>
          <Chart rows={rows} syncId="recovery" domain={[(min: number) => Math.floor(Math.min(min, protocol.readiness.redHrvBelowMs) - 4), (max: number) => Math.ceil(Math.max(max, protocol.readiness.greenHrvMs) + 4)]} unit=" ms">
            <ReferenceLine y={protocol.readiness.greenHrvMs} stroke="var(--color-good)" strokeDasharray="4 3" />
            <ReferenceLine y={protocol.readiness.redHrvBelowMs} stroke="var(--color-critical)" strokeDasharray="4 3" />
            <Line dataKey="hrv" name="HRV" stroke={AQUA} strokeWidth={2} dot={rows.length > 40 ? false : { r: 3 }} connectNulls isAnimationActive={false} />
          </Chart>
        </Panel>
        <Panel title="Sleep hours">
          {staged && <Legend items={[['var(--color-stage-deep)', 'Deep'], ['var(--color-stage-light)', 'Light or other'], ['var(--color-stage-rem)', 'REM']]} />}
          <Chart rows={rows} syncId="recovery" domain={[0, (max: number) => Math.ceil(Math.max(max, 9))]} format={(n) => fmtSleep(Math.round(n * 60))} tick={(n) => `${n}h`}>
            <ReferenceLine y={protocol.readiness.greenSleepMin / 60} stroke="var(--color-good)" strokeDasharray="4 3" />
            {staged
              ? ([['deep', 'Deep'], ['rest', 'Light or other'], ['rem', 'REM']] as const).map(([key, name]) => <Bar key={key} dataKey={key} name={name} stackId="sleep" fill={`var(--color-stage-${key === 'rest' ? 'light' : key})`} maxBarSize={18} isAnimationActive={false} />)
              : <Area dataKey="sleep" name="Sleep" stroke={BLUE} fill={BLUE} fillOpacity={0.15} strokeWidth={2} dot={rows.length > 40 ? false : { r: 2 }} connectNulls isAnimationActive={false} />}
          </Chart>
        </Panel>
        <Panel title="Training intensity (L / M / H)">
          <Chart rows={rows} syncId="recovery" height={110} domain={[0, 3]} ticks={[1, 2, 3]} format={(n) => LOADS[n] ?? ''}>
            <Bar dataKey="load" name="Intensity" fill={ORANGE} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          </Chart>
        </Panel>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {nextDayHrv(daily.filter((d) => d.date >= addDays(from, -1) && d.date <= to)).map((x) => (
            <div key={x.intensity} className="rounded-xl bg-raised p-2">
              <dt className="text-xs text-muted">Next-day HRV after {x.intensity}</dt>
              <dd className="text-lg font-black">{x.hrv ?? '–'}</dd>
              <dd className="text-xs text-muted">n = {x.n}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-muted">{r == null ? 'Sleep / HRV correlation appears after 5 paired mornings.' : `Sleep vs HRV correlation r = ${r.toFixed(2)} across ${paired.length} mornings (association, not proof of cause).`}</p>
        <DataTable rows={rows} columns={[{ key: 'hrv', label: 'HRV' }, { key: 'sleep', label: 'Sleep', format: (n) => fmtSleep(Math.round(n * 60)) }, { key: 'load', label: 'Load', format: (n) => LOADS[n] }]} />
      </Card>}

      {figures && extras && hasBoth && <CalibrationCard />}
      </>}

      {figures && athlete.insights.length + athlete.legacy.length + athlete.failureAudit.length > 0 && <Card title="Reference and history" info="reference">
        {athlete.insights.map((i) => <p key={i.title} className="mb-2 text-sm"><strong>{i.title}.</strong> {i.text}</p>)}
        {athlete.legacy.length > 0 && (
          <ul className="divide-y divide-line">
            {athlete.legacy.map((l) => (
              <li key={l.period} className="py-2 text-sm">
                <p className="font-bold">{l.period}: {l.weight}</p>
                <p className="text-muted">Body fat {l.bodyFat} · visceral {l.visceral} · {l.note}</p>
              </li>
            ))}
          </ul>
        )}
        {athlete.failureAudit.length > 0 && (
          <>
            <h3 className="mt-3 text-sm font-bold">Lessons from last time</h3>
            <ol className="list-decimal pl-5 text-sm text-muted">{athlete.failureAudit.map((x) => <li key={x}>{x}</li>)}</ol>
          </>
        )}
      </Card>}
      <Journey />
      </>}
      </div>
    </>
  );
}

/** Everything with a figure on one day. */
function DayCard({ date, calories }: { date: string; calories: boolean }) {
  const { daily, scans } = useApp();
  const d = daily.find((x) => x.date === date);
  const weight = scans.find((s) => s.date === date && s.device === 'Hume')?.weightKg;
  const n = (x: number) => Math.round(x).toLocaleString('en-GB');
  const minutes = d?.workout?.reduce((m, e) => m + (e.minutes ?? 0), 0);
  const rows: [string, string | undefined][] = [
    ['Weight', !calories || weight == null ? undefined : `${weight} kg`],
    ['Steps', d?.steps == null ? undefined : n(d.steps)],
    ['Energy burned', !calories || d?.burnKcal == null ? undefined : `${n(d.burnKcal)} kcal`],
    ['Active energy', !calories || d?.activeKcal == null ? undefined : `${n(d.activeKcal)} kcal`],
    ['Calories eaten', !calories || !d?.foods?.length ? undefined : `${n(totals(d.foods).kcal)} kcal`],
    ['Water', d?.water ? `${n(d.water)} ml` : undefined],
    ['Training', minutes ? `${n(minutes)} min` : undefined],
    ['Sleep', d?.sleepMin == null ? undefined : fmtSleep(d.sleepMin)],
    ['HRV', d?.hrv == null ? undefined : `${d.hrv} ms`],
    ['Resting heart rate', d?.rhr == null ? undefined : `${d.rhr} bpm`],
  ];
  const shown = rows.filter(([, v]) => v);
  return (
    <Card title="The day in figures">
      {shown.length
        ? <dl className="space-y-1 text-sm">{shown.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="font-bold tabular-nums">{value}</dd></div>)}</dl>
        : <p className="text-sm text-muted">Nothing recorded on this day.</p>}
    </Card>
  );
}

function CalibrationCard() {
  const { scans } = useApp();
  return (
    <Card title="Hume vs BioAge calibration delta" info="calibration">
      <table className="w-full text-sm tabular-nums">
        <thead><tr className="text-left text-muted"><th className="py-1 font-semibold">Metric</th><th className="text-right font-semibold">Latest</th><th className="text-right font-semibold">Rolling</th><th className="text-right font-semibold">Pairs</th></tr></thead>
        <tbody>
          {calibrationDelta(scans).map((m) => (
            <tr key={m.key} className="border-t border-line">
              <td className="py-2">{m.label}</td>
              <td className="text-right">{m.latest ? signed(round(m.latest.delta), m.unit) : '–'}</td>
              <td className="text-right font-bold">{m.average == null ? '–' : signed(m.average, m.unit)}</td>
              <td className="text-right text-muted">{m.pairs}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Delta = Hume minus BioAge, pairing scans taken within a day of each other. Rolling = mean of the last 5 pairs.</p>
    </Card>
  );
}

const hours = (min?: number) => (min == null ? undefined : round(min / 60, 2));
const signed = (n: number, unit: string) => `${n > 0 ? '+' : ''}${n}${unit === '%' ? ' pts' : unit ? ` ${unit}` : ''}`;
const refLabel = (value: string) => ({ value, position: 'insideTopLeft' as const, fill: MUTED, fontSize: 11 });

function Legend({ items }: { items: [string, string][] }) {
  return (
    <ul className="mb-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {items.map(([c, l]) => <li key={l} className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-3 rounded-sm" style={{ background: c }} />{l}</li>)}
    </ul>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-2">
      <h3 className="text-xs font-semibold text-muted">{title}</h3>
      {children}
    </div>
  );
}

function Chart({ rows, children, height = 180, domain, unit = '', format, tick = format, ticks, syncId }: {
  rows: Row[]; children: ReactNode; height?: number; domain: [any, any]; unit?: string; format?: (n: number) => string; tick?: (n: number) => string; ticks?: number[]; syncId?: string;
}) {
  const show = format ?? ((n: number) => `${Math.round(n * 10) / 10}${unit}`);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} syncId={syncId} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={(d) => fmtDate(d, { day: 'numeric', month: 'short' })} stroke={MUTED} fontSize={11} minTickGap={32} tickLine={false} />
        <YAxis width={44} domain={domain} ticks={ticks} allowDataOverflow={false} stroke={MUTED} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(n) => (tick ? tick(n) : String(n))} />
        <Tooltip contentStyle={{ background: 'var(--color-raised)', border: `1px solid ${GRID}`, borderRadius: 10, color: INK, fontSize: 12 }} itemStyle={{ color: INK }}
          labelFormatter={(d) => fmtDate(String(d))} formatter={(v) => show(Number(v))} />
        {children}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function DataTable({ rows, columns }: { rows: Row[]; columns: Column[] }) {
  const [open, setOpen] = useState(false);
  const filled = rows.filter((r) => columns.some((c) => r[c.key] != null)).reverse();
  return (
    <div className="mt-2">
      <button type="button" className="min-h-11 text-xs link" onClick={() => setOpen(!open)}>{open ? 'Hide table' : 'Show as table'}</button>
      {open && (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-xs tabular-nums">
            <thead><tr className="text-left text-muted"><th>Date</th>{columns.map((c) => <th key={c.key} className="text-right">{c.label}</th>)}</tr></thead>
            <tbody>
              {filled.map((r) => (
                <tr key={r.date} className="border-t border-line">
                  <td className="py-1">{fmtDate(r.date)}</td>
                  {columns.map((c) => <td key={c.key} className="text-right">{r[c.key] == null ? '–' : c.format ? c.format(r[c.key] as number) : r[c.key]}</td>)}
                </tr>
              ))}
              {!filled.length && <tr><td colSpan={columns.length + 1} className="py-2 text-muted">Nothing logged in this range.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
