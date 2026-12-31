import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useApp } from '../data';
import { PERIODS, localNextSteps, localNotes, metrics, range, type DayRow, type Metrics, type Period } from '../engine/report';
import { PROMPT_VERSION, SCHEMA, available, parseAnalysis, prompt, type Analysis, type Context } from '../engine/reportPrompt';
import { waterGoal } from '../lib/waterGoal';
import { dnaAdvice } from '../engine/dna';
import { MEDALS, scoreDay } from '../engine/streaks';
import { MedalMark, useStreakData } from './Streak';
import { addDays, fmtDate, mondayOf } from '../engine/dates';
import { REPORT_LIMIT_MS } from '../lib/aiLimits';
import { PROVIDERS, getKey, getModel, getProvider, provider, setProvider, type Provider } from '../lib/aiSettings';
import { prefs } from '../lib/prefs';
import { Sheet } from './Info';
import Brand from './Brand';
import { Button, Card, Modal, Segmented, Toggle } from './ui';
import Pager, { span } from './Pager';

interface Saved { analysis: Analysis; by: string; model: string; version: string; on: string }

function useMetrics(period: Period, back: number) {
  const { daily, scans, state, today } = useApp();
  const first = [state.programmeStart, ...daily.map((d) => d.date), ...scans.map((s) => s.date)].sort()[0];
  const { from, to } = range(period, today, first, back);
  const data = { daily, scans, profile: state.profile, injuries: state.injuries, waterGoal: waterGoal(state.profile) };
  const before = period === 'all' ? null : range(period, today, first, back + 1);
  const context: Context = {
    profile: state.profile, injuries: state.injuries, stepGoal: state.stepGoal, waterGoal: data.waterGoal,
    previous: before ? metrics(data, before.from, before.to) : undefined,
    stillRunning: period !== 'all' && back === 0,
  };
  return { m: metrics(data, from, to), context, first, today };
}

const stored = (key: string): Saved | null => {
  try {
    return JSON.parse(prefs.report(key) ?? 'null');
  } catch {
    return null;
  }
};

/** A report being written. Kept outside the screen, so looking elsewhere does not lose it. */
interface Job { busy: boolean; status: string; since: number; error: string; done?: Promise<void> }
const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();
const watch = (changed: () => void) => { listeners.add(changed); return () => { listeners.delete(changed); }; };
const put = (key: string, job: Job) => { jobs.set(key, job); listeners.forEach((l) => l()); };
const useJob = (key: string) => useSyncExternalStore(watch, () => jobs.get(key));

function write(key: string, period: Period, m: Metrics, context: Context, today: string): Promise<void> {
  const running = jobs.get(key);
  if (running?.busy) return running.done!;
  const since = Date.now();
  const job: Job = { busy: true, status: 'Writing your report…', since, error: '' };
  put(key, job);
  job.done = (async () => {
    try {
      const { askAI } = await import('../lib/ai');
      let model = getModel();
      const by = provider().name;
      const reply = await askAI([{ type: 'text', text: prompt(period, m, context) }], SCHEMA, {
        limitMs: REPORT_LIMIT_MS,
        quick: true,
        onStatus: (status) => put(key, { ...jobs.get(key)!, status }),
        onModel: (id) => { model = id; },
      });
      const saved: Saved = { analysis: parseAnalysis(reply, available(m)), by, model, version: PROMPT_VERSION, on: today };
      prefs.setReport(key, JSON.stringify(saved));
      put(key, { busy: false, status: '', since, error: '' });
    } catch (e) {
      put(key, { busy: false, status: '', since, error: (e as Error).message });
    }
  })();
  return job.done;
}

/** Says it is still working, for how long, and how long it can go on. */
function Writing({ job }: { job: Job }) {
  const [seconds, setSeconds] = useState(() => Math.round((Date.now() - job.since) / 1000));
  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.round((Date.now() - job.since) / 1000)), 1000);
    return () => clearInterval(id);
  }, [job.since]);
  const most = REPORT_LIMIT_MS / 1000;
  return (
    <div className="rounded-xl bg-raised p-3">
      <p className="flex items-center gap-2 font-bold">
        <span aria-hidden className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-volt border-t-transparent motion-reduce:animate-none" />
        <span role="status" className="min-w-0 flex-1">{job.status}</span>
        <span className="flex-none text-xs font-normal whitespace-nowrap text-muted tabular-nums">{Math.min(seconds, most)}&nbsp;s</span>
      </p>
      <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface"><div className="fab h-full rounded-full transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${Math.min(100, (seconds / most) * 100)}%` }} /></div>
      <p className="mt-2 text-xs text-muted">I am writing your report. This can take up to {most} seconds, and usually less. You can use other tabs meanwhile, and it will be here when you come back.</p>
    </div>
  );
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
    m.activity?.averageSteps != null && ['Steps a day', m.activity.averageSteps.toLocaleString('en-GB')],
    m.activity?.averageBurnKcal != null && ['Energy burned a day', `${m.activity.averageBurnKcal.toLocaleString('en-GB')} kcal`],
    m.food && ['Calories a day', m.food.averageKcal.toLocaleString('en-GB')],
    m.protein && ['Protein a day', `${m.protein.averageG}g`],
    m.training && ['Sets', `${m.training.sets}`],
    m.training && m.training.volumeKg > 0 && ['Weight lifted', `${m.training.volumeKg.toLocaleString('en-GB')} kg`],
    m.training && m.training.minutes > 0 && ['Training time', `${m.training.minutes} min`],
    m.training && m.training.distanceKm > 0 && ['Distance', `${m.training.distanceKm} km`],
    m.sleep && ['Sleep', `${Math.floor(m.sleep.averageMin / 60)} h ${m.sleep.averageMin % 60} m`],
    m.recovery.averageHrvMs != null && ['HRV', `${m.recovery.averageHrvMs} ms`],
    m.weight && ['Weight change', `${m.weight.changeKg > 0 ? '+' : ''}${m.weight.changeKg} kg`],
    !m.limits.hideNumbers && m.bestStreak > 1 && ['Longest streak', `${m.bestStreak} days`],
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
      {!m.limits.hideNumbers && medals.some(Boolean) && (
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
  const { m, context, first, today } = useMetrics(period, back);
  const key = `${period}:${m.from}:${provider().company}`;
  const job = useJob(key);
  const [consent, setConsent] = useState(false);
  const [auto, setAuto] = useState(prefs.autoReport);
  // Other services that already have a key, offered when the chosen one fails.
  const others = (Object.keys(PROVIDERS) as Provider[]).filter((p) => p !== getProvider() && getKey(p));
  const [other, setOther] = useState<Provider>();
  const next = other && others.includes(other) ? other : others[0];
  /** Set while asking to send to a different service. Nothing changes unless it is agreed. */
  const [via, setVia] = useState<Provider>();
  const company = via ? PROVIDERS[via].company : provider().company;
  const close = () => { setConsent(false); setVia(undefined); };
  const send = () => {
    if (via) setProvider(via);
    close();
    void write(`${period}:${m.from}:${provider().company}`, period, m, context, today);
  };
  const saved = stored(key);
  const { daily, genetics } = useApp();
  const advice = dnaAdvice(genetics, m.limits);
  const invented = daily.some((d) => d.sample && d.date >= m.from && d.date <= m.to);
  const steps = localNextSteps(m);
  return (
    <div className="space-y-4">
      <Segmented label="Report period" options={PERIODS} value={period} onChange={(p: Period) => { setPeriod(p); setBack(0); }} />
      {period !== 'all' && <Pager label={span(m.from, m.to)} earlier={m.from > first} later={back > 0} onEarlier={() => setBack(back + 1)} onLater={() => setBack(back - 1)} />}
      {invented && <p className="text-sm font-semibold text-warn">▲ Includes sample data. Remove it in Dev tools.</p>}
      <Card><Infographic m={m} period={period} /></Card>
      <Card title="Observations and recommendations">
        <div className="space-y-3 text-sm">
          <ul className="list-disc space-y-1 pl-5">{localNotes(m).map((n) => <li key={n}>{n}</li>)}</ul>
          {steps.length > 0 && <div><p className="font-bold text-volt">Try next</p><ol className="mt-1 list-decimal space-y-1 pl-5">{steps.map((s) => <li key={s}>{s}</li>)}</ol></div>}
          <p className="text-xs text-muted">Worked out on this device from fixed rules, not by AI.</p>
        </div>
        {advice.length > 0 && (
          <div className="mt-3 border-t border-line pt-3 text-sm">
            <p className="font-bold text-volt">From your DNA report</p>
            <ul className="mt-1 space-y-2">{advice.map((a) => <li key={a.title}><span className="font-semibold">{a.title}.</span> {a.advice}</li>)}</ul>
            <p className="mt-1 text-xs text-muted">Quoted from the report you imported, and kept on this device. Not medical advice.</p>
          </div>
        )}
      </Card>
      <Card title="AI analysis" info="report">
        <div className="space-y-3 text-sm">
          {!getKey() && !saved && <p className="text-muted">Add an AI key in your account, under "AI features", for a fuller, written analysis. It will appear here.</p>}
          {getKey() && !saved && !job?.busy && <p>{provider().company} reads these figures against your goal and writes back here. It is kept on this device.</p>}
          {getKey() && !saved && !job?.busy && <Button variant="primary" className="w-full" disabled={!m.loggedDays} onClick={() => setConsent(true)}>{job?.error ? 'Try again' : 'Get AI analysis'}</Button>}
          {job?.busy && <Writing job={job} />}
          {job?.error && <p role="alert" className="font-semibold text-warn">▲ {job.error}</p>}
          {job?.error && next && (
            <div className="space-y-2 rounded-xl bg-raised p-3">
              <label className="block font-semibold">Or try another AI service
                <select className="mt-1" value={next} onChange={(e) => setOther(e.target.value as Provider)}>
                  {others.map((p) => <option key={p} value={p}>{PROVIDERS[p].name}</option>)}
                </select>
              </label>
              <Button variant="primary" className="w-full" onClick={() => { setVia(next); setConsent(true); }}>Try with {PROVIDERS[next].company}</Button>
              <p className="text-xs text-muted">It becomes your chosen service until you change it in your account.</p>
            </div>
          )}
          {saved && (
            <>
              <p className="text-base font-black">{saved.analysis.headline}</p>
              <ul className="space-y-2">{saved.analysis.observations.map((o, i) => <li key={i} className="flex gap-2"><span aria-label={o.tone} className={`font-black ${TONE[o.tone][1]}`}>{TONE[o.tone][0]}</span><span>{o.finding}<span className="block text-xs text-muted">{o.evidence}</span></span></li>)}</ul>
              {saved.analysis.recommendations.length > 0 && <div><p className="font-bold text-volt">Try next</p><ol className="mt-1 list-decimal space-y-2 pl-5">{saved.analysis.recommendations.map((r, i) => <li key={i}>{r.action}<span className="block text-xs text-muted">{r.reason}</span></li>)}</ol></div>}
              {saved.analysis.next_focus && <p className="rounded-xl bg-raised p-3"><strong>Focus:</strong> {saved.analysis.next_focus}</p>}
              <p className="text-xs text-muted">Written by {saved.by} ({saved.model}) on {fmtDate(saved.on)}, prompt {saved.version}. AI can be wrong; this is not medical advice.</p>
              {getKey() && !job?.busy && <Button className="w-full" onClick={() => setConsent(true)}>{job?.error ? 'Try again' : 'Write it again'}</Button>}
            </>
          )}
          {getKey() && <Toggle label="Write my weekly report automatically" hint={`Sends last week's figures and setup answers to ${provider().company} when you first open the app in a new week.`} checked={auto} onChange={(v) => { prefs.setAutoReport(v); setAuto(v); }} />}
        </div>
      </Card>
      {consent && (
        <Modal title="Send these figures for analysis?" actions={<><Button onClick={close}>Not now</Button><Button variant="primary" onClick={send}>Send</Button></>}>
          <p>These go to {company} using your API key: totals and daily figures for this period and the one before (food, water, training, steps, energy burned, sleep, HRV, weight and supplement days), and your targets.</p>
          <p>Also your setup answers that shape the advice: goal and target weight, age range, sex, experience, planned sessions, everyday activity, eating pattern, sore areas and any health limits.</p>
          <p className="text-muted">Your name, journal, mood, notes, allergies and photos are not sent.</p>
        </Modal>
      )}
    </div>
  );
}

/** Offers last week's report once, early in a new week. */
export function WeekReady() {
  const { today } = useApp();
  const { m, context } = useMetrics('week', 1);
  const week = addDays(mondayOf(today), -7);
  const [seen, setSeen] = useState(() => prefs.reportSeen() === week);
  const [open, setOpen] = useState(false);
  const started = useRef(false);
  const key = `week:${m.from}:${provider().company}`;
  const job = useJob(key);
  const note = job?.busy ? 'Writing your analysis…' : job?.error ? `Analysis not written: ${job.error}` : stored(key) ? 'Analysis included.' : '';
  useEffect(() => {
    if (started.current || !m.loggedDays || !prefs.autoReport() || !getKey() || stored(key)) return;
    started.current = true;
    void write(key, 'week', m, context, today);
  }, [key, m, context, today]);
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
