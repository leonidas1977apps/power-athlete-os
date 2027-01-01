// The virtual coach, named after the training buddy: a chat about your own figures, opened from the mortarboard at the top.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useApp } from '../data';
import { badges, nextTier } from '../engine/badges';
import { coachSystem } from '../engine/coachPrompt';
import { dayDetailFor, latestBody, recentTraining } from '../engine/coachData';
import { trainingAdvice, FOCUS } from '../engine/coach';
import { dnaPlan } from '../engine/dnaPlan';
import { starterReason } from '../engine/starter';
import { sleepAdvice } from '../engine/sleepHabits';
import { addDays, diffDays } from '../engine/dates';
import { journey } from '../engine/journey';
import { dayPlan } from '../engine/plan';
import { readiness } from '../engine/readiness';
import { metrics, range } from '../engine/report';
import { guard } from '../engine/targets';
import { STEPS } from '../engine/activity';
import { getKey, provider } from '../lib/aiSettings';
import { CHAT_LIMIT_MS } from '../lib/aiLimits';
import type { Turn } from '../lib/chat';
import { prefs } from '../lib/prefs';
import { face } from '../content/coaches';
import { aiCoach } from '../lib/coach';
import { coachName } from '../lib/coachName';
import { waterGoal } from '../lib/waterGoal';
import { sleepGoalFor } from '../lib/sleepGoal';
import Icon from './Icons';
import { Sheet } from './Info';
import { Button } from './ui';

const OPEN = 'athlete-os:coach';
/** Opens the coach from anywhere, with a question ready. */
export const askLeonidas = (question = '') => dispatchEvent(new CustomEvent(OPEN, { detail: question }));

const IDEAS = ['Sum up today. What next?', 'How is my week going?', 'How can I sleep better?', 'Am I on course for my goal?'];

// The conversation is kept outside the sheet, so closing it does not lose an answer on its way.
interface Chat { turns: Turn[]; writing: string | null; error: string; since: number; /** The service the error came from. */ from?: string }
let chat: Chat | null = null;
const listeners = new Set<() => void>();
const load = (): Chat => {
  let turns: Turn[] = [];
  try { turns = JSON.parse(prefs.chat() ?? '[]'); } catch { /* start afresh */ }
  return { turns, writing: null, error: '', since: 0 };
};
const current = () => (chat ??= load());
const put = (next: Partial<Chat>) => {
  chat = { ...current(), ...next };
  if (next.turns) prefs.setChat(next.turns.length ? JSON.stringify(next.turns.slice(-40)) : null);
  listeners.forEach((l) => l());
};
const watch = (changed: () => void) => { listeners.add(changed); return () => { listeners.delete(changed); }; };

async function send(system: string, turns: Turn[]) {
  put({ turns, writing: '', error: '', since: Date.now(), from: provider().company });
  try {
    const { askCoach } = await import('../lib/chat');
    const reply = await askCoach(system, turns, (writing) => put({ writing }), { onStatus: () => put({ writing: '' }) });
    put({ turns: [...turns, { role: 'coach', text: reply }], writing: null });
  } catch (e) {
    put({ writing: null, error: (e as Error).message });
  }
}

function useSystem() {
  const { daily, scans, state, protocol, today, genetics } = useApp();
  return () => {
    const data = { daily, scans, profile: state.profile, injuries: state.injuries, waterGoal: waterGoal(state.profile) };
    const first = [state.programmeStart, ...daily.map((d) => d.date), ...scans.map((s) => s.date)].sort()[0];
    const at = (period: 'week' | 'month', back = 0) => { const r = range(period, today, first, back); return metrics(data, r.from, r.to); };
    const hidden = !!state.profile && guard(state.profile).hideNumbers;
    const log = daily.find((d) => d.date === today);
    const level = readiness(daily, today, protocol).level;
    const plan = dayPlan(today, { state, protocol, today, level, genetics });
    const road = journey(state.profile, scans, state.injuries, today);
    const stepGoal = state.stepGoal ?? STEPS.suggested;
    const p = state.profile;
    const adviceFor = (ready: typeof level, deload: boolean, charge?: number) => {
      const { focus, why } = trainingAdvice({
        goal: p?.goal ?? 'fitness', age: p?.age ?? 30, charge, level: ready, deload, dna: dnaPlan(genetics),
        yesterdayHigh: daily.find((d) => d.date === addDays(today, -1))?.intensity === 'H', starter: starterReason(p), caution: !!p?.health.some((h) => h === 'condition' || h === 'diabetes'),
      });
      return { ...FOCUS[focus], why };
    };
    const next = hidden ? [] : badges({ daily, scans, today, waterGoal: data.waterGoal, stepGoal, sleepGoal: sleepGoalFor(state.sleepGoal, state.profile?.age), journey: road })
      .flatMap((c) => { const t = c.key === 'weight' || (c.key === 'weighIns' && (p?.age ?? 99) < 18) ? undefined : nextTier(c); return t ? [`${c.title}: ${t.label} (now ${c.current})`] : []; });
    return coachSystem({
      name: coachName(),
      week: at('week'),
      month: at('month'),
      context: { profile: state.profile, injuries: state.injuries, stepGoal: state.stepGoal, waterGoal: data.waterGoal, previous: at('week', 1), stillRunning: true },
      today: {
        date: today, time: new Date().toTimeString().slice(0, 5), session: plan.session.title, sessionKind: plan.session.kind, sessionSummary: plan.session.summary,
        plannedExercises: plan.exercises.map((e) => `${e.swappedFor ?? e.name}: ${e.plannedSets ? `${e.plannedSets} x ${e.reps}` : 'rest it'}${e.caution ? ` (${e.caution})` : ''}`),
        planNotes: plan.notes, advice: adviceFor(level, plan.meso.isDeload, log?.charge), readiness: level, eating: plan.nutrition,
        ...dayDetailFor(log, hidden),
      },
      recentTraining: recentTraining(daily, today, hidden),
      body: hidden ? undefined : latestBody(scans, today),
      sleepHabits: state.profile?.sleep && { ...state.profile.sleep, usualBedtime: state.profile.bedtime, guidance: sleepAdvice(state.profile.sleep) },
      journey: road && !hidden ? { startKg: road.startKg, nowKg: road.nowKg, targetKg: road.targetKg, plannedKgPerWeek: Math.round(road.perWeek * 100) / 100, actualKgPerWeek: road.actualPerWeek, daysLeft: road.daysLeft, expectedDate: road.eta, status: road.status } : undefined,
      events: (state.events ?? []).filter((e) => e.date >= today && e.date <= addDays(today, 60)).map((e) => ({ inDays: diffDays(e.date, today), name: e.name, size: e.size })),
      badgesNext: next.slice(0, 4),
    });
  };
}

function Avatar({ className = 'h-9 w-9' }: { className?: string }) {
  const ai = aiCoach();
  return ai
    ? <img src={face(ai)} alt="" className={`flex-none rounded-full object-cover ${className}`} />
    : <span aria-hidden className={`fab flex flex-none items-center justify-center rounded-full text-on-volt ${className}`}><Icon name="coach" className="h-1/2 w-1/2" /></span>;
}

function CoachSheet({ question, onClose }: { question: string; onClose: () => void }) {
  const system = useSystem();
  const name = coachName();
  const { turns, writing, error } = useSyncExternalStore(watch, current);
  const company = provider().company;
  useEffect(() => { if (current().from && current().from !== company) put({ error: '' }); }, [company]);
  const [agreed, setAgreed] = useState(() => prefs.coachAgreed() === `${company}:2`);
  const [text, setText] = useState(question);
  const end = useRef<HTMLDivElement>(null);
  const busy = writing != null;
  const ready = !!getKey() && agreed;

  const ask = (say: string) => {
    const words = say.trim();
    if (!words || busy || !ready) return;
    setText('');
    void send(system(), [...turns, { role: 'user', text: words }]);
  };
  // A question brought from elsewhere in the app is asked straight away, once.
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current && question && ready) { asked.current = true; ask(question); }
  }, [ready]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [turns.length, writing, error]);

  const bubble = (t: Turn, i: number) => t.role === 'user'
    ? <li key={i} className="ml-10 flex justify-end"><p className="rounded-2xl rounded-br-md bg-volt px-3.5 py-2.5 text-[0.9375rem] whitespace-pre-wrap text-on-volt">{t.text}</p></li>
    : <li key={i} className="mr-6 flex items-end gap-2"><Avatar className="h-7 w-7" /><p className="min-w-0 rounded-2xl rounded-bl-md bg-raised px-3.5 py-2.5 text-[0.9375rem] break-words whitespace-pre-wrap">{t.text}</p></li>;

  return (
    <Sheet tall title={`${name}, AI Virtual Coach`} onClose={onClose}
      heading={<div className="flex items-center gap-3"><Avatar /><h2 className="text-lg leading-tight font-bold">{name}<span className="block text-xs font-normal text-muted">AI Virtual Coach</span></h2></div>}
      footer={ready && (
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <input aria-label={`Message ${name}`} placeholder={`Message ${name}…`} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} className="rounded-full!" />
          <button type="submit" aria-label="Send" disabled={!text.trim() || busy} className="fab flex h-12 w-12 flex-none items-center justify-center rounded-full text-on-volt disabled:opacity-40"><Icon name="send" className="h-5 w-5" /></button>
        </form>
      )}>
      {!getKey() ? (
        <div className="space-y-3">
          <p>{name} runs on the AI service of your choice, using your own API key. Add one in your account, under "AI features", then come back.</p>
          <a href="#account" onClick={onClose} className="inline-block rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">Go to your account</a>
        </div>
      ) : !agreed ? (
        <div className="space-y-3">
          <p>To answer about you, each message goes to {company} using your API key, together with your recent figures (food totals, water, exercises and sets, steps, sleep, HRV, heart rate, weight and body fat, supplement days), your plan, targets and setup answers.</p>
          <p className="text-muted">Your name, journal, mood, notes, allergies and photos are not sent. What you type is, so leave out anything you would rather not share. {company} charges your account for each answer.</p>
          <Button variant="primary" className="w-full" onClick={() => { prefs.setCoachAgreed(`${company}:2`); setAgreed(true); }}>Agree and start</Button>
        </div>
      ) : (
        <>
          <p className="text-center text-xs text-muted">Ask anything about your training, food, sleep or goal. {name} is an AI and can be wrong; this is not medical advice.</p>
          <ul className="space-y-3">
            {turns.map(bubble)}
            {busy && (writing ? bubble({ role: 'coach', text: writing }, -1) : (
              <li className="flex items-end gap-2"><Avatar className="h-7 w-7" /><p role="status" className="rounded-2xl rounded-bl-md bg-raised px-3.5 py-2.5 text-muted">Thinking. This can take up to {CHAT_LIMIT_MS / 1000} seconds.</p></li>
            ))}
          </ul>
          {error && (
            <div role="alert" className="space-y-2">
              <p className="font-semibold text-warn">▲ {error}</p>
              <Button onClick={() => void send(system(), turns)}>Try again</Button>
            </div>
          )}
          {!busy && (
            <div className="flex flex-wrap justify-end gap-2">
              {(turns.length ? [] : IDEAS).map((q) => <button key={q} type="button" onClick={() => ask(q)} className="min-h-11 rounded-full border border-line px-3 text-sm font-semibold">{q}</button>)}
              {turns.length > 0 && <button type="button" onClick={() => put({ turns: [], error: '' })} className="min-h-11 text-xs link">Clear this chat</button>}
            </div>
          )}
          <div ref={end} />
        </>
      )}
    </Sheet>
  );
}

/** The mortarboard in the header. */
export default function CoachButton() {
  const [question, setQuestion] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => setQuestion((e as CustomEvent<string>).detail);
    addEventListener(OPEN, open);
    return () => removeEventListener(OPEN, open);
  }, []);
  return (
    <>
      <button type="button" data-tour="coach" aria-haspopup="dialog" aria-label={`Ask ${coachName()}, your AI Virtual Coach`} onClick={() => setQuestion('')} className="flex h-11 min-w-11 flex-none items-center justify-center gap-1 rounded-full border border-line px-2 text-[0.6875rem] font-bold whitespace-nowrap text-volt @max-[20.25rem]:px-0">
        {aiCoach() ? (
          // No picture here: the coach's face is in the chat itself. Narrow screens keep just the name.
          <span className="px-1.5 text-ink"><span className="@max-[20.25rem]:hidden">Ask </span>{coachName()}</span>
        ) : (
          <>
            <Icon name="coach" className="h-5 w-5" />
            {/* Narrow phones and larger text leave no room beside the name, so the picture stands alone. */}
            <span className="text-ink @max-[20.25rem]:hidden">Ask {coachName()}</span>
          </>
        )}
      </button>
      {question != null && <CoachSheet question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
