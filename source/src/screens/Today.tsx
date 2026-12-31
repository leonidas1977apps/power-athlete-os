import Streak from '../components/Streak';
import Warnings from '../components/Warnings';
import { SyncNudge } from '../components/AutoSync';
import { WeekReady } from '../components/Report';
import { useState } from 'react';
import { useApp, useNow } from '../data';
import { Badge, Banner, Card, Chip } from '../components/ui';
import InfoButton from '../components/Info';
import PhaseTracks from '../components/PhaseTracks';
import { activeInjuries, areaLabel } from '../engine/journal';
import DailyCard from '../components/DailyCard';
import { WaterCard, WeightCard } from '../components/Glance';
import Checklist from '../components/Checklist';
import GoalsGlance from '../components/goals/GoalsGlance';
import More from '../components/More';
import MealCard from '../components/MealCard';
import { BurnCard, StepsCard } from '../components/Activity';
import FastingCard from '../components/Fasting';
import { GoalCard, useGoal } from '../components/GoalMeter';
import { caffeineLeft, hidesNumbers } from '../engine/targets';
import { waterGoal } from '../lib/waterGoal';
import TrainingAdvice from '../components/TrainingAdvice';
import { dayPlan, type DayPlan } from '../engine/plan';
import { readiness, type Readiness } from '../engine/readiness';
import { hydrationDistortion } from '../engine/trends';
import { dnaCutoff } from '../engine/dna';
import { ELECTROLYTE_SYMPTOMS } from '../engine/symptoms';
import { addDays, fmtDate, fmtDuration } from '../engine/dates';
import { nutritionOf } from '../components/Eating';
import { eatingWindow, toClock } from '../engine/eating';
import { greeting } from '../engine/greeting';

const NUTRITION = { open: 'Regular meals', '18:6': '18:6 Fast', '16:8': '16:8 Fast (gentle)', omad: 'OMAD', fast: '36 to 40 h Fasting Shield', refeed: 'Re-Feed' };
const LOAD = { L: 'Low', M: 'Medium', H: 'High' };

export default function Today() {
  const app = useApp();
  const { state, protocol, daily, scans, today, genetics } = app;
  const log = daily.find((d) => d.date === today);
  const ready = readiness(daily, today, protocol);
  const plan = dayPlan(today, { state, protocol, today, level: ready.level, genetics });
  const fasting = plan.nutrition === 'fast' || !!state.activeFast;
  const symptoms = log?.symptoms ?? [];
  const now = useNow(60_000);
  const distortion = [today, addDays(today, -1)].map((d) => hydrationDistortion(scans, d, app.athlete.hydration.alertBelowPct)).find(Boolean);

  return (
    <>
      <header>
        <p className="text-sm text-muted">{fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="text-[clamp(1.125rem,5.2vw,1.875rem)] font-black tracking-tight break-words">{greeting(now.getHours(), state.profile?.name)}</h1>
      </header>

      {!hidesNumbers(state.profile) && <div data-tour="streak"><Streak /></div>}
      <SyncNudge />
      <Warnings date={today} />
      <DailyCard />
      <WaterCard />
      <div data-tour="food"><GoalCard date={today} /></div>
      <div data-tour="training"><TrainingCard plan={plan} /></div>
      <WeightCard />
      {!hidesNumbers(state.profile) && <GoalsGlance />}
      <Checklist />
      {/* Up top, so what to do about eating right now is the first thing seen. */}
      {plan.nutrition !== 'open' && <FastingCard plan={plan} />}
      <WeekReady />
      <Ahead />
      <PhaseTracks plan={plan} />
      <ReadinessCard ready={ready} />
      <div data-tour="eating"><ModeBanner plan={plan} maintenance={protocol.dietBreak.maintenanceKcal} /></div>
      <More>
        {state.extras !== false && <MealCard plan={plan} />}
        <CaffeineClock />
        <BurnCard />
        <div data-find="steps"><StepsCard /></div>
      </More>

      {distortion && (
        <Banner tone="info" title="Intracellular Dehydration Distortion">
          <p>Do not panic; rehydrate and re-check after refeed. ({distortion.device}: body water {distortion.bodyWaterPct}%, {fmtDate(distortion.date)}.)</p>
        </Banner>
      )}
      {fasting && symptoms.some((s) => ELECTROLYTE_SYMPTOMS.includes(s)) && (
        <Banner tone="warn" title="Fasting Electrolyte Alert">
          <p>Take 1/4 to 1/2 tsp sea salt in 500 ml water, plus an evening Magnesium Glycinate top-up.</p>
          <p className="font-semibold">If it does not settle, or you feel faint, confused or notice palpitations, end the fast, eat and get medical advice.</p>
        </Banner>
      )}
      {(log?.lumen ?? 0) >= 3 && (
        <Banner tone="info" title={`Lumen ${log!.lumen} while fasted (dawn phenomenon)`}>
          <p>Do a 45 to 60 min easy Zone 2 walk to clear cortisol-driven glucose.</p>
        </Banner>
      )}
      {symptoms.includes('niggle') && !(state.rehabLower || state.rehabUpper) && (
        <Banner tone="warn" title="Niggle logged: respect it">
          <p>Early pain signals count. Under "Something sore?" on Log, tap the joint to see what would change.</p>
        </Banner>
      )}
    </>
  );
}

/** What is coming up and what is healing, so the day makes sense at a glance. */
function Ahead() {
  const { state, today } = useApp();
  const next = (state.events ?? []).filter((e) => e.date >= today && e.date <= addDays(today, 7)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const injured = activeInjuries(state.injuries, today);
  return (
    <>
      {next && (
        <Banner tone="info" title={next.date === today ? `Enjoy today: ${next.name}` : `Coming up: ${next.name}, ${fmtDate(next.date, { weekday: 'long' })}`}>
          <p>{next.date === today ? 'No guilt. Log what you can, roughly is fine, and carry on as normal tomorrow.' : 'Eat normally until then. Do not save up by skipping meals.'}</p>
        </Banner>
      )}
      {injured.length > 0 && <Banner tone="warn" title={`Healing: ${injured.map((i) => areaLabel(i.area).toLowerCase()).join(', ')}`}><p>Your session has been adjusted. Mark it healed in the injury log, under Log, when it is.</p></Banner>}
    </>
  );
}

function ModeBanner({ plan, maintenance }: { plan: DayPlan; maintenance: number | null }) {
  const { state, protocol, today } = useApp();
  const { windows } = protocol;
  const own = state.eating && eatingWindow(plan.date, nutritionOf(state, protocol, today), state.eating);
  const goal = useGoal(plan.date);
  const { profile } = useApp().state;
  const hidden = profile && !goal;
  const usual = plan.nutrition === '18:6' || plan.nutrition === '16:8' || plan.nutrition === 'omad' ? windows[plan.nutrition] : null;
  const window = own ? { start: toClock(own.open), end: toClock(own.close) } : usual;
  return (
    <div className="rounded-2xl border border-volt bg-volt/10 p-4">
      <div className="flex items-center gap-1.5">
        <p className="text-xs font-bold text-muted">Eating today</p>
        <InfoButton topic="metabolicMode" />
      </div>
      <p className="text-xl font-black">{NUTRITION[plan.nutrition]}</p>
      <p className="text-sm">
        {window && `Eating window ${window.start} to ${window.end}. `}
        {!plan.protein ? 'No food today: water and electrolytes.' : goal ? `Protein about ${goal.t.protein}g.` : hidden || !plan.protein[1] ? '' : `Protein ${plan.protein[0]} to ${plan.protein[1]}g.`}
      </p>
      {plan.diet.inBreak && !hidden && <p className="text-sm">{maintenance ? `Maintenance: about ${maintenance} kcal.` : 'Set your maintenance calorie estimate in your account.'}</p>}
      <p className="text-sm">Training: {plan.session.title}</p>
      <p className="text-sm">Water: aim for {waterGoal(profile) / 1000} litres.</p>
      {plan.meso.isDeload && <p className="mt-1 text-sm font-semibold text-warn">Easy week: fewer lifting sets, and keep cardio gentle.</p>}
    </div>
  );
}

const LIGHTS = {
  green: { label: 'GREEN', text: 'Proceed as planned.', ring: 'bg-good' },
  amber: { label: 'AMBER', text: 'Auto-regulate: RIR 2 to 3, no HIIT, Zone 2 instead.', ring: 'bg-warn' },
  red: { label: 'RED', text: 'CNS protection: Active Recovery / Zone 2 walk and Sleep Rescue.', ring: 'bg-critical' },
  pending: { label: 'CHECK IN', text: 'Optional: log last night\'s sleep to see whether to push or take it easy.', ring: 'border-2 border-dashed border-muted/50 bg-raised' },
};

function ReadinessCard({ ready }: { ready: Readiness }) {
  const l = LIGHTS[ready.level];
  return (
    <Card title="Readiness" info="readiness">
      <div className="flex items-center gap-4">
        <div aria-hidden className={`flex h-14 w-14 flex-none items-center justify-center rounded-full ${l.ring}`}>
          {ready.level === 'pending' && <span className="text-2xl font-black text-muted">?</span>}
        </div>
        <div>
          <p className="text-lg font-black">{l.label}</p>
          <p className="text-sm">{l.text}</p>
        </div>
      </div>
      {ready.reasons.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm text-muted">{ready.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {ready.level === 'red' && (
        <div className="mt-3 rounded-xl border border-critical p-3 text-sm">
          <p className="font-bold">Why not push today?</p>
          <p>Stacked High days and short nights suppress HRV and break a cut. Leave 48 h between hard sessions. Today's win is a walk and an early night.</p>
        </div>
      )}
      {(ready.level === 'amber' || ready.level === 'red') && ready.reasons.some((r) => r.startsWith('Sleep')) && (
        <p className="mt-2 text-sm text-muted">Short on sleep: do not force an early redline session.</p>
      )}
      {!ready.checkedIn && <a href="#log" className="mt-3 inline-block rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">30-second check-in</a>}
    </Card>
  );
}

function CaffeineClock() {
  const { protocol, state, genetics } = useApp();
  const now = useNow(30_000);
  const cut = dnaCutoff(protocol.caffeineCutoff, genetics);
  const left = caffeineLeft(now, cut.time, state.profile?.bedtime);
  const limit = state.profile && state.profile.age < 18
    ? 'Under 18, keep caffeine low and skip energy drinks.'
    : `Daily limit ${state.profile?.health.includes('pregnant') ? '200 mg' : '300 to 400 mg'}.`;
  return (
    <Card title="Caffeine cut-off" info="caffeine" right={<Badge tone={left > 0 ? 'good' : 'critical'}>{left > 0 ? 'Open' : 'No more'}</Badge>}>
      <p className="text-lg font-bold tabular-nums">{left > 0 ? `${fmtDuration(left)} until ${cut.time}` : `No more caffeine today (after ${cut.time}).`}</p>
      <p className="text-xs text-muted">Later caffeine can cost you sleep. {limit}</p>
      {cut.from && <p className="mt-1 text-xs font-semibold text-volt">Earlier because of your DNA report ({cut.from}).</p>}
    </Card>
  );
}

function TrainingCard({ plan }: { plan: DayPlan }) {
  const { daily, today, state } = useApp();
  const [short, setShort] = useState(false);
  const [open, setOpen] = useState(false);
  // Joint-care work is kept; the rest is trimmed to the first few lifts.
  const exercises = short ? [...plan.exercises.filter((e) => e.prehab).slice(0, 2), ...plan.exercises.filter((e) => !e.prehab).slice(0, 2)] : plan.exercises;
  const yesterdayHigh = daily.find((d) => d.date === addDays(today, -1))?.intensity === 'H';
  return (
    <Card title="Training" info="training" right={<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 -my-3 text-xs font-semibold text-muted">{open ? 'Hide ▴' : 'Details ›'}</button>}>
      <button type="button" onClick={() => setOpen(!open)} className="block w-full text-left">
        <span className="block text-2xl font-bold tracking-tight">{plan.session.title}</span>
        <span className="block text-sm text-muted">
          {[plan.session.kind !== 'rest' && `${short ? 20 : state.profile?.minutes ?? 45} min`, exercises.length > 0 && `${exercises.length} exercise${exercises.length === 1 ? '' : 's'}`, `${LOAD[plan.intensity].toLowerCase()} effort`].filter(Boolean).join(' · ')}
        </span>
        {!open && plan.dna.length > 0 && <span className="mt-1 block text-xs font-semibold text-volt">{plan.dna.length === 1 ? '1 note' : `${plan.dna.length} notes`} from your DNA report</span>}
      </button>
      {yesterdayHigh && plan.slot.intensity === 'H' && <div className="mt-2"><Banner tone="warn" title="Two High days back-to-back"><p>Hard sessions need 48 h between them. Today has been eased.</p></Banner></div>}
      {open && <div className="mt-3 border-t border-line pt-3">
      <p className="mb-3 text-sm text-muted">{plan.session.summary}</p>
      <TrainingAdvice />
      {plan.slot.session !== 'rest' && <div className="mt-2"><Chip on={short} onClick={() => setShort(!short)}>Only 20 minutes?</Chip></div>}
      {short && <p className="mt-2 text-sm">{plan.exercises.length ? 'Short version: warm up for three minutes, do these, stop at 20.' : 'Do the first 20 minutes at an easy, steady effort. That counts.'}</p>}
      {exercises.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {exercises.map((e) => (
            <li key={e.name} className="flex items-start justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-semibold">{e.swappedFor ?? e.name}</span>
                {e.swappedFor && <span className="block text-xs text-muted">Swapped from {e.name}</span>}
                {e.prehab && <span className="mt-2.5 mb-1 block"><Badge tone="volt">Joint care</Badge></span>}
                {e.caution && <span className="block text-xs font-semibold text-warn">▲ {e.caution}</span>}
              </span>
              <span className="text-right whitespace-nowrap tabular-nums">{e.plannedSets ? `${e.plannedSets} × ${e.reps}` : 'Rest'}</span>
            </li>
          ))}
        </ul>
      )}
      {plan.notes.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm">{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      {plan.dna.length > 0 && (
        <div className="mt-3 rounded-xl bg-raised p-3">
          <h3 className="text-xs font-bold text-volt">From your DNA report</h3>
          <ul className="mt-1 space-y-2 text-sm">
            {plan.dna.map((e) => <li key={e.text}>{e.text}<span className="block text-xs text-muted">{e.from}</span></li>)}
          </ul>
        </div>
      )}
      <a href="#log" className="mt-3 inline-block rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">Track this workout</a>
      <p className="mt-3 text-sm"><a href="#log" className="link">Something sore? Tell the app under Log</a></p>
      </div>}
    </Card>
  );
}
