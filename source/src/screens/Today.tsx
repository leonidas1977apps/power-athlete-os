import Water from '../components/Water';
import Streak from '../components/Streak';
import { WeekReady } from '../components/Report';
import { useState } from 'react';
import { useApp, useNow } from '../data';
import { patchState, saveDaily } from '../db';
import { Badge, Banner, Button, Card, Chip, Field, Modal, Toggle } from '../components/ui';
import InfoButton from '../components/Info';
import PhaseTracks from '../components/PhaseTracks';
import { activeInjuries, areaLabel } from '../engine/journal';
import Wellbeing from '../components/Wellbeing';
import DailyCard from '../components/DailyCard';
import { SorePicker } from '../components/Rehab';
import { GoalCard, useGoal } from '../components/GoalMeter';
import { caffeineLeft, guard } from '../engine/targets';
import TrainingAdvice from '../components/TrainingAdvice';
import { dayPlan, fastStartWarnings, type DayPlan } from '../engine/plan';
import { readiness, type Readiness } from '../engine/readiness';
import { supplementCards } from '../engine/supplements';
import { hydrationDistortion } from '../engine/trends';
import { dnaCutoff } from '../engine/dna';
import { ELECTROLYTE_SYMPTOMS } from '../engine/symptoms';
import { addDays, atTime, fmtDate, fmtDuration, localDate } from '../engine/dates';

const NUTRITION = { open: 'Regular meals', '18:6': '18:6 Fast', '16:8': '16:8 Fast (gentle)', omad: 'OMAD', fast: '36 to 40 h Fasting Shield', refeed: 'Re-Feed' };
const LOAD = { L: 'Low', M: 'Medium', H: 'High' };
const hhmm = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return `${localDate(d)}T${hhmm(d)}`;
};

export default function Today() {
  const app = useApp();
  const { state, protocol, daily, scans, today } = app;
  const log = daily.find((d) => d.date === today);
  const ready = readiness(daily, today, protocol);
  const plan = dayPlan(today, { state, protocol, today, level: ready.level });
  const fasting = plan.nutrition === 'fast' || !!state.activeFast;
  const symptoms = log?.symptoms ?? [];
  const distortion = [today, addDays(today, -1)].map((d) => hydrationDistortion(scans, d, app.athlete.hydration.alertBelowPct)).find(Boolean);

  return (
    <>
      <header>
        <p className="text-sm text-muted">{fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="text-[clamp(1.125rem,5.2vw,1.875rem)] font-black tracking-tight">Today's Plan... You've got this!</h1>
      </header>

      <DailyCard />
      <div data-tour="streak"><Streak /></div>
      <WeekReady />
      <Ahead />
      <PhaseTracks plan={plan} />
      <div data-tour="eating"><ModeBanner plan={plan} maintenance={protocol.dietBreak.maintenanceKcal} /></div>
      <div data-tour="food"><GoalCard date={today} /></div>
      <AdviceCard />
      <div data-tour="training"><TrainingCard plan={plan} /></div>
      <Water date={today} />
      <ReadinessCard ready={ready} />
      <Wellbeing key={today} date={today} />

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
          <p>Early pain signals count. Under "Something sore?" in today's training, tap the joint to see what would change.</p>
        </Banner>
      )}

      {plan.nutrition !== 'open' && <FastingCard plan={plan} />}
      <CaffeineClock />
      {state.extras !== false && <NutritionCard plan={plan} />}
      {state.extras === false ? null : state.profile && guard(state.profile).reasons.length > 0
        ? <Card title="Supplements" info="supplements"><p className="text-sm">Because of your health answers, no supplement list is suggested. Ask a pharmacist or your doctor what is right for you.</p></Card>
        : <div data-goal="supplements" className="space-y-4"><Supplements plan={plan} /></div>}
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
  const { windows } = useApp().protocol;
  const goal = useGoal(plan.date);
  const hidden = useApp().state.profile && !goal;
  const window = plan.nutrition === '18:6' || plan.nutrition === '16:8' || plan.nutrition === 'omad' ? windows[plan.nutrition] : null;
  return (
    <div className="rounded-2xl border border-volt bg-volt/10 p-4">
      <div className="flex items-center gap-1.5">
        <p className="text-xs font-bold tracking-widest text-muted uppercase">Eating today</p>
        <InfoButton topic="metabolicMode" />
      </div>
      <p className="text-xl font-black">{NUTRITION[plan.nutrition]}</p>
      <p className="text-sm">
        {window && `Eating window ${window.start} to ${window.end}. `}
        {!plan.protein ? 'No food today: water and electrolytes.' : goal ? `Protein about ${goal.t.protein}g.` : hidden || !plan.protein[1] ? '' : `Protein ${plan.protein[0]} to ${plan.protein[1]}g.`}
      </p>
      {plan.diet.inBreak && !hidden && <p className="text-sm">{maintenance ? `Maintenance: about ${maintenance} kcal.` : 'Set your maintenance calorie estimate under Plan.'}</p>}
      <p className="text-sm">Training: {plan.session.title}</p>
      {plan.meso.isDeload && <p className="mt-1 text-sm font-semibold text-warn">Easy week: fewer lifting sets, and keep cardio gentle.</p>}
    </div>
  );
}

const LIGHTS = {
  green: { label: 'GREEN', text: 'Proceed as planned.', ring: 'bg-good' },
  amber: { label: 'AMBER', text: 'Auto-regulate: RIR 2 to 3, no HIIT, Zone 2 instead.', ring: 'bg-warn' },
  red: { label: 'RED', text: 'CNS protection: Active Recovery / Zone 2 walk and Sleep Rescue.', ring: 'bg-critical' },
  pending: { label: 'CHECK IN', text: 'Optional: log last night\'s sleep to see whether to push or take it easy.', ring: 'bg-line' },
};

function ReadinessCard({ ready }: { ready: Readiness }) {
  const l = LIGHTS[ready.level];
  return (
    <Card title="Readiness" info="readiness">
      <div className="flex items-center gap-4">
        <div aria-hidden className={`h-14 w-14 flex-none rounded-full ${l.ring}`} />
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

function FastingCard({ plan }: { plan: DayPlan }) {
  const { state, protocol, foods, daily, today } = useApp();
  const avoid = [...foods.foods.filter((f) => f.uml >= foods.tiers.redMin).map((f) => f.name), ...protocol.refeed.avoid];
  const now = useNow(15_000);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const fast = state.activeFast;

  const start = () => {
    setConfirm(null);
    void patchState({ activeFast: { startedAt: new Date().toISOString(), targetHours: protocol.fasting.targetHours } });
  };
  // Always confirm: a stray tap should never start a 36 h fast.
  const requestStart = () => setConfirm(fastStartWarnings(new Date(), { state, protocol, daily }));

  if (fast) {
    const started = new Date(fast.startedAt).getTime();
    const elapsed = now.getTime() - started;
    const target = started + fast.targetHours * 3_600_000;
    const priming = target - 30 * 60_000;
    const hours = elapsed / 3_600_000;
    return (
      <Card title="Fast in progress" info="eatingWindow" right={<Badge tone="volt">Target {Number(fast.targetHours.toFixed(1))} h</Badge>}>
        <p className="text-4xl font-black tabular-nums">{fmtDuration(elapsed)}</p>
        <p className="text-sm">{now.getTime() < target ? `Re-feed in ${fmtDuration(target - now.getTime())}, at ${hhmm(new Date(target))} on ${fmtDate(localDate(new Date(target)), { weekday: 'short' })}.` : 'Target reached: re-feed now.'}</p>
        <div className="my-3 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-volt" style={{ width: `${Math.min(100, (elapsed / (target - started)) * 100)}%` }} /></div>
        {hours >= protocol.fasting.maxHours && <Banner tone="critical" title={`Past the ${protocol.fasting.maxHours} h maximum: break the fast now.`} />}
        {now.getTime() >= priming
          ? <Banner tone="good" title="Priming now"><p>{protocol.refeed.priming}</p></Banner>
          : <p className="text-sm text-muted">Priming at {hhmm(new Date(priming))} (T-30 min).</p>}
        {hours >= protocol.fasting.electrolyteAfterHours && <p className="mt-2 text-sm text-warn">Over {protocol.fasting.electrolyteAfterHours} h: 1/4 tsp salt / electrolytes every 4 to 6 h. No training beyond an easy walk.</p>}
        <div className="mt-3">
          <Field label="Fast started (edit if you forgot to tap Start)">
            <input type="datetime-local" value={toLocalInput(fast.startedAt)} max={toLocalInput(now.toISOString())}
              onChange={(e) => e.target.value && patchState({ activeFast: { ...fast, startedAt: new Date(e.target.value).toISOString() } })} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => patchState({ activeFast: null, lastFast: { startedAt: fast.startedAt, endedAt: new Date().toISOString() } })}>Break fast now</Button>
          {now.getTime() < priming && <Button onClick={() => patchState({ activeFast: { ...fast, targetHours: hours + 0.5 } })}>Prime now, eat in 30 min</Button>}
          <Button onClick={() => patchState({ activeFast: null })}>Discard</Button>
        </div>
      </Card>
    );
  }

  let title = 'Eating window';
  let line = '';
  if (plan.nutrition === '18:6' || plan.nutrition === '16:8' || plan.nutrition === 'omad') {
    const w = protocol.windows[plan.nutrition];
    const open = atTime(now, w.start).getTime();
    const close = atTime(now, w.end).getTime();
    const t = now.getTime();
    line = t < open ? `Opens in ${fmtDuration(open - t)} (${w.start}).` : t < close ? `Open: closes in ${fmtDuration(close - t)} (${w.end}).` : `Closed. Opens in ${fmtDuration(open + 86_400_000 - t)}.`;
  } else if (plan.nutrition === 'fast') {
    title = '36 to 40 h fast scheduled';
    line = 'Rest or an easy Zone 2 walk only. Start the timer from your last meal.';
  } else {
    title = 'Re-Feed protocol';
  }

  return (
    <Card title={title} info="eatingWindow">
      {line && <p className="text-lg font-bold">{line}</p>}
      {plan.nutrition === 'refeed' && (
        <div className="space-y-2 text-sm">
          <p><strong>1. Priming.</strong> {protocol.refeed.priming}</p>
          <p><strong>2. First meal.</strong> {protocol.refeed.firstMeal}</p>
          {avoid.length > 0 && <p className="text-warn"><strong>Avoid:</strong> {avoid.join(', ')}.</p>}
        </div>
      )}
      {(!state.profile || state.profile.eating === 'programme') && <Button className="mt-3" variant={plan.nutrition === 'fast' ? 'primary' : 'ghost'} onClick={requestStart}>Start extended fast</Button>}
      {confirm && (
        <Modal title={`Start a ${protocol.fasting.targetHours} h fast now?`} actions={<><Button variant={confirm.length ? 'primary' : 'ghost'} onClick={() => setConfirm(null)}>Don't start</Button><Button variant={confirm.length ? 'ghost' : 'primary'} onClick={start}>{confirm.length ? 'Start anyway' : 'Start fast'}</Button></>}>
          {confirm.map((w) => <p key={w}>▲ {w}</p>)}
          <p className="text-muted">Rest or an easy Zone 2 walk only while fasting.</p>
        </Modal>
      )}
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
    <Card title="Caffeine cut-off" info="caffeine" right={<Badge tone={left > 0 ? 'good' : 'critical'}>{left > 0 ? '✓ Open' : '■ Closed'}</Badge>}>
      <p className="text-lg font-bold tabular-nums">{left > 0 ? `${fmtDuration(left)} until ${cut.time}` : `No more caffeine today (after ${cut.time}).`}</p>
      <p className="text-xs text-muted">Later caffeine can cost you sleep. {limit}</p>
      {cut.from && <p className="mt-1 text-xs font-semibold text-volt">Earlier because of your DNA report ({cut.from}).</p>}
    </Card>
  );
}

function AdviceCard() {
  return (
    <Card title="What to train today" info="training">
      <TrainingAdvice />
    </Card>
  );
}

function TrainingCard({ plan }: { plan: DayPlan }) {
  const { daily, today } = useApp();
  const [short, setShort] = useState(false);
  // Joint-care work is kept; the rest is trimmed to the first few lifts.
  const exercises = short ? [...plan.exercises.filter((e) => e.prehab).slice(0, 2), ...plan.exercises.filter((e) => !e.prehab).slice(0, 2)] : plan.exercises;
  const yesterdayHigh = daily.find((d) => d.date === addDays(today, -1))?.intensity === 'H';
  return (
    <Card title="Today's training" info="training" right={<Badge tone={plan.intensity === 'H' ? 'warn' : 'plain'}>{LOAD[plan.intensity]}</Badge>}>
      <p className="font-bold">{plan.session.title}</p>
      <p className="text-sm text-muted">{plan.session.summary}</p>
      {yesterdayHigh && plan.slot.intensity === 'H' && <div className="mt-2"><Banner tone="warn" title="Two High days back-to-back"><p>Hard sessions need 48 h between them. Today has been eased.</p></Banner></div>}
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
      <a href="#log" className="mt-3 inline-block rounded-xl bg-volt px-4 py-2 text-sm font-bold text-on-volt">Track this workout</a>
      <SorePicker />
    </Card>
  );
}

function NutritionCard({ plan }: { plan: DayPlan }) {
  const { protocol } = useApp();
  if (plan.nutrition === 'fast') return null;
  return (
    <Card title="Meal sequence" info="mealSequence">
      <ol className="list-decimal pl-5 text-sm">{protocol.mealSequence.map((s) => <li key={s}>{s}</li>)}</ol>
      {plan.protein === protocol.protein.training && protocol.protein.leucineG && <p className="mt-2 text-sm">{protocol.protein.pulses} protein pulses, each with at least {protocol.protein.leucineG}g leucine.</p>}
      {protocol.dailyTargets.length > 0 && <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold">Daily targets</summary>
        <dl className="mt-2 space-y-1">{protocol.dailyTargets.map((t) => <div key={t.label}><dt className="inline font-semibold">{t.label}: </dt><dd className="inline text-muted">{t.value}</dd></div>)}</dl>
      </details>}
    </Card>
  );
}

function Supplements({ plan }: { plan: DayPlan }) {
  const { supplements, daily, today, protocol } = useApp();
  const now = useNow(60_000);
  const log = daily.find((d) => d.date === today);
  const taken = new Set(log?.taken ?? []);
  const cards = supplementCards(supplements, plan.mode, plan.trainingDay, !!log?.highSweat);
  const { state, genetics } = useApp();
  const until = dnaCutoff(protocol.caffeineCutoff, genetics).time;
  const cutOff = caffeineLeft(now, until, state.profile?.bedtime) <= 0;
  const toggle = (id: string) => {
    const next = new Set(taken);
    if (!next.delete(id)) next.add(id);
    void saveDaily(today, { taken: [...next] });
  };
  if (!supplements.blocks.length) return null;
  return (
    <Card title="Supplements and hydration" info="supplements" right={<Badge>{{ fed: 'Fed', omad: 'OMAD', fast: 'Fasting Shield', refeed: 'Re-Feed', deload: 'Deload' }[plan.mode]}</Badge>}>
      <Toggle label="High-sweat session today" hint="Turns on the electrolyte bolus." checked={!!log?.highSweat} onChange={(v) => saveDaily(today, { highSweat: v })} />
      {cards.map((block) => (
        <fieldset key={block.id} className="mt-3 border-t border-line pt-3">
          <legend className="float-left w-full text-sm font-bold"><span className="text-volt">{block.time}</span> {block.title}</legend>
          {block.note && <p className="clear-both text-xs text-muted">{block.note}</p>}
          <div className="clear-both">
            {block.items.map((item) => (
              <label key={item.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={taken.has(item.id)} disabled={item.caffeine && cutOff && !taken.has(item.id)} onChange={() => toggle(item.id)} />
                <span className={taken.has(item.id) ? 'text-muted line-through' : ''}>
                  {item.name} <span className="text-muted">· {item.dose}</span>
                  {item.caffeine && cutOff && <span className="block text-xs text-critical">Past the {until} cut-off.</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </Card>
  );
}
