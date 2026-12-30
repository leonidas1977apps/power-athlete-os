import { useEffect, useRef, useState } from 'react';
import { useApp } from '../data';
import { PERIODS, localNextSteps, localNotes, metrics, range, type DayRow, type Metrics, type Period } from '../engine/report';
import { PROMPT_VERSION, SCHEMA, available, parseAnalysis, prompt, type Analysis } from '../engine/reportPrompt';
import { DEFAULT_GOAL } from '../engine/water';
import { dnaAdvice } from '../engine/dna';
import { MEDALS, scoreDay } from '../engine/streaks';
import { MedalMark, useStreakData } from './Streak';
import { addDays, fmtDate, mondayOf } from '../engine/dates';
import { getKey, getModel, provider } from '../lib/aiSettings';
import { prefs } from '../lib/prefs';
import { Sheet } from './Info';
import Brand from './Brand';
import { Button, Card, Modal, Segmented, Toggle } from './ui';

interface Saved { analysis: Analysis; by: string; model: string; version: string; on: string }

function useMetrics(period: Period, back: number) {
  const { daily, scans, state, today } = useApp();
  const first = [state.programmeStart, ...daily.map((d) => d.date), ...scans.map((s) => s.date)].sort()[0];
  const { from, to } = range(period, today, first, back);
  return { m: metrics({ daily, scans, profile: state.profile, injuries: state.injuries, waterGoal: prefs.waterGoal() || DEFAULT_GOAL }, from, to), first, today };
}

const stored = (key: string): Saved | null => {
  try {
    return JSON.parse(prefs.report(key) ?? 'null');
  } catch {
    return null;
  }
};

async function write(period: Period, m: Metrics, today: string): Promise<Saved> {
  const { askAI } = await import('../lib/ai');
  const reply = await askAI([{ type: 'text', text: prompt(period, m) }], SCHEMA);
  return { analysis: parseAnalysis(reply, available(m)), by: provider().name, model: getModel(), version: PROMPT_VERSION, on: today };
}

function Ring({ label, value, share }: { label: string; value: string; share?: number }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-raised p-3 text-center">
      <svg viewBox="0 0 80 80" className="h-20 w-20" aria-hidden>
        <circle cx="40" cy="40" r="33" fill="none" stroke="var(--color-line)" strokeWidth="8" />
        {share != null && <circle cx="40" cy="40" r="33" fill="none" stroke="var(--color-volt)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${Math.max(0.001, Math.min(1, share)) * 207.3} 207.3`} transform="rotate(-90 40 40)" />}
        <text x="40" y="45" textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--color-ink)">{share == null ? '' : `${Math.round(share * 100)}%`}</text>
      </svg>
      <p className="mt-1 text-sm font-black tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

/** One bar per day, or per week once there are more than a month of days. */
function Bars({ title, days, pick, unit, goal, colour }: { title: string; days: DayRow[]; pick: (d: DayRow) => number | undefined; unit: string; goal?: number; colour: string }) {
  if (days.length < 2 || !days.some((d) => pick(d) != null)) return null;
  const size = days.length > 31 ? 7 : 1;
  const bars = Array.from({ length: Math.ceil(days.length / size) }, (_, i) => {
    const values = days.slice(i * size, (i + 1) * size).map(pick).filter((x): x is number => x != null);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  });
  const top = Math.max(goal ?? 0, ...bars, 1);
  return (
    <figure>
      <figcaption className="mb-1 flex justify-between gap-2 text-xs"><span className="font-bold">{title}{size > 1 ? ' (weekly average)' : ''}</span><span className="text-muted">peak {Math.round(Math.max(...bars)).toLocaleString('en-GB')} {unit}</span></figcaption>
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" className="h-16 w-full" role="img" aria-label={`${title} over ${days.length} days, peak ${Math.round(Math.max(...bars))} ${unit}`}>
        {bars.map((v, i) => <rect key={i} x={(i * 300) / bars.length + 1} width={Math.max(1, 300 / bars.length - 2)} y={60 - (v / top) * 58} height={(v / top) * 58} rx="2" fill={colour} />)}
        {goal != null && <path d={`M0 ${60 - (goal / top) * 58}H300`} stroke="var(--color-ink)" strokeDasharray="4 4" opacity="0.6" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="flex justify-between text-xs text-muted"><span>{fmtDate(days[0].date, { day: 'numeric', month: 'short' })}</span><span>{fmtDate(days.at(-1)!.date, { day: 'numeric', month: 'short' })}</span></div>
    </figure>
  );
}

function Infographic({ m, period }: { m: Metrics; period: Period }) {
  const data = useStreakData();
  const medals = m.days.map((d) => scoreDay(d.date, data).medal);
  const moods = m.days.map((d) => d.mood).filter((x): x is number => x != null);
  const facts = [
    m.food && ['Calories a day', m.food.averageKcal.toLocaleString('en-GB')],
    m.protein && ['Protein a day', `${m.protein.averageG} g`],
    m.training && ['Sets', `${m.training.sets}`],
    m.training && m.training.volumeKg > 0 && ['Weight lifted', `${m.training.volumeKg.toLocaleString('en-GB')} kg`],
    m.training && m.training.minutes > 0 && ['Training time', `${m.training.minutes} min`],
    m.training && m.training.distanceKm > 0 && ['Distance', `${m.training.distanceKm} km`],
    m.sleep && ['Sleep', `${Math.floor(m.sleep.averageMin / 60)} h ${m.sleep.averageMin % 60} m`],
    m.recovery.averageHrvMs != null && ['HRV', `${m.recovery.averageHrvMs} ms`],
    m.weight && ['Weight change', `${m.weight.changeKg > 0 ? '+' : ''}${m.weight.changeKg} kg`],
    m.bestStreak > 1 && ['Longest streak', `${m.bestStreak} days`],
    m.supplements && ['Supplement days', `${m.supplements.daysTicked}`],
    m.recovery.activeInjuries > 0 && ['Injuries', `${m.recovery.activeInjuries}`],
    moods.length > 0 && ['Mood (stays here)', `${Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10} / 5`],
  ].filter((x): x is string[] => !!x);
  return (
    <div className="space-y-4">
      <div>
        <Brand className="text-xl" />
        <p className="mt-2 text-lg font-black">Your {period === 'all' ? 'journey so far' : period}</p>
        <p className="text-xs text-muted">{fmtDate(m.from)}{m.to !== m.from && ` to ${fmtDate(m.to)}`}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Ring label="Days logged" value={`${m.loggedDays} of ${m.dayCount}`} share={m.loggedDays / m.dayCount} />
        <Ring label="Water goal days" value={m.water ? `${m.water.goalDays} of ${m.dayCount}` : 'Not logged'} share={m.water ? m.water.goalDays / m.dayCount : undefined} />
        <Ring label="Training days" value={m.training ? `${m.training.trainingDays} of ${m.dayCount}` : 'Not logged'} share={m.training ? m.training.trainingDays / m.dayCount : undefined} />
      </div>
      {medals.some(Boolean) && (
        <dl aria-label="Medals earned" className="grid grid-cols-4 gap-2 text-center">
          {MEDALS.map((x) => <div key={x.value} className="flex flex-col items-center rounded-xl border border-line p-2"><MedalMark medal={x.value} className="h-6 w-6" /><dd className="text-lg font-black tabular-nums">{medals.filter((v) => v === x.value).length}</dd><dt className="text-xs text-muted">{x.label}</dt></div>)}
        </dl>
      )}
      {facts.length > 0 && <dl className="grid grid-cols-2 gap-2">{facts.map(([k, v]) => <div key={k} className="rounded-xl border border-line p-2"><dt className="text-xs text-muted">{k}</dt><dd className="text-lg font-black tabular-nums">{v}</dd></div>)}</dl>}
      <Bars title="Calories" days={m.days} pick={(d) => d.kcal} unit="kcal" goal={m.food?.targetKcal} colour="var(--color-volt)" />
      <Bars title="Water" days={m.days} pick={(d) => d.water} unit="ml" goal={m.water?.goalMl} colour="var(--color-s1)" />
      <Bars title="Tracked training" days={m.days} pick={(d) => d.trainingMin} unit="min" colour="var(--color-s2)" />
      <Bars title="Sleep" days={m.days} pick={(d) => (d.sleepMin == null ? undefined : d.sleepMin / 60)} unit="h" colour="var(--color-s3)" />
    </div>
  );
}

const TONE = { win: ['✓', 'text-good'], watch: ['▲', 'text-warn'], neutral: ['•', 'text-muted'] } as const;

export function ReportView({ initial = 'week', initialBack = 0 }: { initial?: Period; initialBack?: number }) {
  const [period, setPeriod] = useState<Period>(initial);
  const [back, setBack] = useState(initialBack);
  const { m, first, today } = useMetrics(period, back);
  const key = `${period}:${m.from}:${provider().company}`;
  const [, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [auto, setAuto] = useState(prefs.autoReport);
  const saved = stored(key);
  const { daily, genetics } = useApp();
  const advice = dnaAdvice(genetics, m.limits);
  const invented = daily.some((d) => d.sample && d.date >= m.from && d.date <= m.to);
  const steps = localNextSteps(m);
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      prefs.setReport(key, JSON.stringify(await write(period, m, today)));
      refresh((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <Segmented label="Report period" options={PERIODS} value={period} onChange={(p: Period) => { setPeriod(p); setBack(0); setError(''); }} />
      {period !== 'all' && (
        <div className="flex justify-between gap-2">
          <Button disabled={m.from <= first} onClick={() => setBack(back + 1)}>‹ Earlier</Button>
          <Button disabled={!back} onClick={() => setBack(back - 1)}>Later ›</Button>
        </div>
      )}
      {invented && <p className="text-sm font-semibold text-warn">▲ Includes sample data. Remove it in Dev tools.</p>}
      <Card><Infographic m={m} period={period} /></Card>
      <Card title="Observations and recommendations" info="report">
        {saved ? (
          <div className="space-y-3 text-sm">
            <p className="text-base font-black">{saved.analysis.headline}</p>
            <ul className="space-y-2">{saved.analysis.observations.map((o, i) => <li key={i} className="flex gap-2"><span aria-label={o.tone} className={`font-black ${TONE[o.tone][1]}`}>{TONE[o.tone][0]}</span><span>{o.finding}<span className="block text-xs text-muted">{o.evidence}</span></span></li>)}</ul>
            {saved.analysis.recommendations.length > 0 && <div><p className="font-bold text-volt">Try next</p><ol className="mt-1 list-decimal space-y-2 pl-5">{saved.analysis.recommendations.map((r, i) => <li key={i}>{r.action}<span className="block text-xs text-muted">{r.reason}</span></li>)}</ol></div>}
            {saved.analysis.next_focus && <p className="rounded-xl bg-raised p-3"><strong>Focus:</strong> {saved.analysis.next_focus}</p>}
            <p className="text-xs text-muted">Written by {saved.by} ({saved.model}) on {fmtDate(saved.on)}, prompt {saved.version}. AI can be wrong; this is not medical advice.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <ul className="list-disc space-y-1 pl-5">{localNotes(m).map((n) => <li key={n}>{n}</li>)}</ul>
            {steps.length > 0 && <div><p className="font-bold text-volt">Try next</p><ol className="mt-1 list-decimal space-y-1 pl-5">{steps.map((s) => <li key={s}>{s}</li>)}</ol><p className="mt-1 text-xs text-muted">Worked out on this device from fixed rules, not by AI.</p></div>}
          </div>
        )}
        {advice.length > 0 && (
          <div className="mt-3 border-t border-line pt-3 text-sm">
            <p className="font-bold text-volt">From your DNA report</p>
            <ul className="mt-1 space-y-2">{advice.map((a) => <li key={a.title}><span className="font-semibold">{a.title}.</span> {a.advice}</li>)}</ul>
            <p className="mt-1 text-xs text-muted">Quoted from the report you imported, and kept on this device. Not medical advice.</p>
          </div>
        )}
        {getKey() ? (
          <Button variant="primary" className="mt-3 w-full" disabled={busy || !m.loggedDays} onClick={() => setConsent(true)}>{busy ? 'Writing your report…' : saved ? 'Write it again' : 'Get AI analysis'}</Button>
        ) : <p className="mt-3 text-sm text-muted">Add an AI key under Plan, in "AI features", for a fuller, written analysis.</p>}
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-warn">▲ {error}</p>}
        {getKey() && <Toggle label="Write my weekly report automatically" hint={`Sends last week's figures to ${provider().company} when you first open the app in a new week.`} checked={auto} onChange={(v) => { prefs.setAutoReport(v); setAuto(v); }} />}
      </Card>
      {consent && (
        <Modal title="Send these figures for analysis?" actions={<><Button onClick={() => setConsent(false)}>Not now</Button><Button variant="primary" onClick={() => { setConsent(false); void run(); }}>Send</Button></>}>
          <p>Totals and daily figures for this period go to {provider().company} using your API key: food, water, training, sleep, HRV, weight and supplement days, your goal and any health limits.</p>
          <p className="text-muted">Your name, journal, mood, notes and photos are not sent.</p>
        </Modal>
      )}
    </div>
  );
}

/** Offers last week's report once, early in a new week. */
export function WeekReady() {
  const { today } = useApp();
  const { m } = useMetrics('week', 1);
  const week = addDays(mondayOf(today), -7);
  const [seen, setSeen] = useState(() => prefs.reportSeen() === week);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const started = useRef(false);
  const key = `week:${m.from}:${provider().company}`;
  useEffect(() => {
    if (started.current || !m.loggedDays || !prefs.autoReport() || !getKey() || stored(key)) return;
    started.current = true;
    setNote('Writing your analysis…');
    write('week', m, today).then((r) => { prefs.setReport(key, JSON.stringify(r)); setNote('Analysis included.'); }, (e: Error) => setNote(`Analysis not written: ${e.message}`));
  }, [key, m, today]);
  const done = () => { prefs.setReportSeen(week); setSeen(true); setOpen(false); };
  if (!m.loggedDays || (seen && !open)) return null;
  return (
    <Card title="Your weekly report is ready">
      <p className="text-sm">Week of {fmtDate(week, { day: 'numeric', month: 'long' })}. {note}</p>
      <div className="mt-3 flex gap-2"><Button variant="primary" onClick={() => setOpen(true)}>See report</Button><Button onClick={done}>Dismiss</Button></div>
      {open && <Sheet title="Weekly report" onClose={done}><ReportView initialBack={1} /></Sheet>}
    </Card>
  );
}
