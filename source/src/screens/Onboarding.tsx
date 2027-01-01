import { useEffect, useState, type ReactNode } from 'react';
import DietPicker from '../components/DietPicker';
import SleepTarget from '../components/SleepTarget';
import { sleepGoalFor } from '../lib/sleepGoal';
import { useApp } from '../data';
import { patchState } from '../db';
import { parseBackup, restoreBackup } from '../backup';
import { AllergyPicker, JointPicker } from '../components/Pickers';
import { soreOf } from '../engine/joints';
import Icon from '../components/Icons';
import Guide, { GUIDES, GuideSays, SHADES, type Pose } from '../components/art/Guide';
import CoachGrid from '../components/CoachFaces';
import MePicker from '../components/Me';
import { aiCoach } from '../lib/coach';
import Brand from '../components/Brand';
import { fanfare } from '../lib/jingle';
import { useSlide } from '../lib/motion';
import { slotFor } from '../engine/plan';
import StepSlider from '../components/StepSlider';
import TrainingWeek, { type DayKind } from '../components/TrainingWeek';
import SleepQuestions from '../components/SleepQuestions';
import { sleepAdvice } from '../engine/sleepHabits';
import ReportUpload from '../components/ReportUpload';
import Group from '../components/Group';
import { STEPS as STEP_GOALS } from '../engine/activity';
import { prefs, type GuideName } from '../lib/prefs';
import { applyProfile } from '../lib/applyProfile';
import { EatingFields, startingTimes } from '../components/Eating';
import { Banner, Button, Field, NumberInput, Segmented, Toggle, num, str } from '../components/ui';
import { DAY_JOB, GOALS, PACES, bmi, guard, minHealthyKg, targets, type Goal, buildSchedule, usualDays } from '../engine/targets';
import InfoButton from '../components/Info';
import { dietShares } from '../engine/dnaPlan';
import type { Profile } from '../types';

const ALL_STEPS = ['welcome', 'you', 'health', 'about', 'goal', 'activity', 'eating', 'routine', 'plan'] as const;

const HEALTH = [
  ['pregnant', 'Pregnant or breastfeeding'],
  ['eating', 'A current or past eating disorder'],
  ['diabetes', 'Diabetes, or medicine for blood sugar'],
  ['condition', 'A heart, kidney or other condition that affects diet'],
] as const;

const PRINCIPLES = [
  ['Evidence over ego', 'Consistency, recovery and clean data, not punishment or arbitrary numbers.', 'weight', 'text-body'],
  ['Biology as the baseline', 'Your body, allergies and injury history come first, not a template.', 'food', 'text-food'],
  ['Private by design', 'Your records stay on your device. No account, no subscription.', 'lock', 'text-volt'],
  ['Adaptive realism', 'Travel, poor sleep and niggles happen. The plan adjusts.', 'sync', 'text-water'],
] as const;

const DAILY = [
  ['Check in', 'About 30 seconds: how you slept, how you feel, anything sore.'],
  ['Follow today', 'What to eat and how to train, adjusted to that check-in.'],
  ['Watch the trend', 'Weeks of data, not one noisy day. Add test results under Biology when you have them.'],
] as const;

const Choice = ({ on, title, hint, onClick }: { on: boolean; title: string; hint: string; onClick: () => void }) => (
  <button type="button" role="radio" aria-checked={on} onClick={onClick} className={`block w-full rounded-3xl border p-4 text-left transition-colors ${on ? 'border-volt bg-volt/10' : 'border-line bg-surface'}`}>
    <span className="flex items-center justify-between gap-2 font-bold">{title}<span aria-hidden className={on ? 'text-volt' : 'invisible'}>✓</span></span>
    <span className="block text-sm text-muted">{hint}</span>
  </button>
);

const kgToStone = (kg: number) => { const lb = Math.round(kg * 2.20462); return [Math.floor(lb / 14), lb % 14]; };
const cmToFeet = (cm: number) => { const inches = Math.round(cm / 2.54); return [Math.floor(inches / 12), inches % 12]; };

/** Keeps what was typed in whichever units are showing, and reports metric. */
function Measure({ label, metric, value, onChange }: { label: 'Weight' | 'Height' | 'Target weight'; metric: boolean; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const height = label === 'Height';
  const split = value == null ? undefined : height ? cmToFeet(value) : kgToStone(value);
  const [a, setA] = useState(metric ? str(value) : str(split?.[0]));
  const [b, setB] = useState(metric ? '' : str(split?.[1]));
  if (metric) return <NumberInput label={`${label} (${height ? 'cm' : 'kg'})`} value={a} onChange={(x) => { setA(x); onChange(num(x)); }} />;
  const report = (major: string, minor: string) => {
    const M = num(major);
    if (M == null) return onChange(undefined);
    const total = (height ? M * 12 : M * 14) + (num(minor) ?? 0);
    onChange(Math.round(total * (height ? 2.54 : 0.453592) * 10) / 10);
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberInput label={`${label} (${height ? 'ft' : 'st'})`} value={a} onChange={(x) => { setA(x); report(x, b); }} />
      <NumberInput label={height ? '(in)' : '(lb)'} value={b} onChange={(x) => { setB(x); report(a, x); }} />
    </div>
  );
}

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const { state, daily, scans, protocol, genetics } = useApp();
  const old = state.profile ?? undefined;
  // Only the Enhanced journey asks for a picture of you: in Classic your buddy stands top right.
  const [STEPS] = useState(() => ALL_STEPS.filter((s) => s !== 'you' || aiCoach()));
  const [step, setStep] = useState(0);
  const slide = useSlide(step);
  const [metric, setMetric] = useState(true);
  const [d, setD] = useState<Partial<Profile>>(() => (old ? { ...old, heightCm: old.heightCm || undefined, weightKg: old.weightKg || undefined, minutes: Math.max(30, old.minutes) } : { pace: 0.5, sessions: 3, minutes: 45, allergens: [], health: [], bedtime: '23:00', eating: 'open' }));
  const [age, setAge] = useState(str(old?.age));
  const [sore, setSore] = useState(() => soreOf(state));
  // A first-time user gets a matching schedule; anyone with a history keeps theirs unless they ask.
  const [times, setTimes] = useState(() => state.eating ?? startingTimes(protocol));
  const fresh = !old && state.extras === false && !daily.length && !scans.length;
  const [picked, setPicked] = useState<number[] | null>(null);
  const [error, setError] = useState('');
  const [stepGoal, setStepGoal] = useState(state.stepGoal ?? STEP_GOALS.suggested);
  const [sleepGoal, setSleepGoal] = useState(state.sleepGoal);
  // New people see silhouettes until they pick; anyone already set up sees their buddy as it is.
  const [who, setWho] = useState<GuideName | undefined>(() => (old ? prefs.guide() : undefined));
  const [skin, setSkin] = useState(() => prefs.skin() || (old ? GUIDES[prefs.guide()].skin : ''));
  const set = (patch: Partial<Profile>) => { setD((x) => ({ ...x, ...patch })); setError(''); };
  const id = STEPS[step];

  // The first week of the plan already in place, which is kept unless a day is changed.
  const current = Array.from({ length: 7 }, (_, i) => slotFor(protocol, i + 1).session);
  const kindOf = (session: string): DayKind => { const kind = protocol.sessions[session]?.kind ?? 'rest'; return kind === 'rest' ? 'rest' : kind === 'lift' ? 'lift' : 'cardio'; };
  const inPlace = current.flatMap((s, i) => (kindOf(s) === 'rest' ? [] : [i]));
  const wanted = d.sessions ?? 0;
  const days = picked ?? (!fresh && (!old || old.sessions === d.sessions) && inPlace.length >= wanted ? inPlace : usualDays(wanted));
  const changed = fresh || days.join() !== inPlace.join();
  const toggleDay = (i: number) => { setPicked(days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort((a, b) => a - b)); setError(''); };

  // After an eating disorder history, height and weight are not asked for. 0 stands for not given.
  const noBody = !!d.health?.includes('eating');
  const complete = d.sex && (noBody || (d.weightKg && d.heightCm)) && d.goal && d.dayJob && d.experience && age;
  const body = { heightCm: d.heightCm ?? 0, weightKg: d.weightKg ?? 0 };
  const profile = complete ? ({ ...d, ...body, age: Number(age), sessions: days.length } as Profile) : null;
  // The health question comes first, so an adult is assumed until the age is given.
  const g = guard({ ...d, ...body, age: num(age) ?? 30, health: d.health ?? [] } as Profile);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // A fat loss goal from before does not carry over once the answers rule out a cut.
  const noCut = g.noDeficit && d.goal === 'lose';
  useEffect(() => { if (noCut) setD((x) => ({ ...x, goal: undefined, targetKg: undefined })); }, [noCut]);

  const problem = (): string => {
    if (id === 'about') {
      if (!d.sex) return 'Choose an option under "Sex".';
      const a = num(age);
      if (a == null || a > 100) return 'Enter your age.';
      if (a < 13) return 'This app is for people aged 13 and over.';
      if (noBody) return '';
      if (!d.weightKg || d.weightKg < 30 || d.weightKg > 300) return 'Enter a weight between 30 and 300 kg.';
      if (!d.heightCm || d.heightCm < 120 || d.heightCm > 230) return 'Enter a height between 120 and 230 cm.';
    }
    if (id === 'goal') {
      if (!d.goal) return 'Pick the goal that matters most right now.';
      if (d.goal === 'lose' && !g.noDeficit && d.targetKg != null) {
        if (d.targetKg >= d.weightKg!) return 'For fat loss, the target should be below your weight now.';
        if (d.targetKg < minHealthyKg(d.heightCm!)) return `The lowest healthy weight for your height is about ${minHealthyKg(d.heightCm!)} kg. Set a target at or above it.`;
      }
      if (d.goal === 'muscle' && d.targetKg != null && d.targetKg <= d.weightKg!) return 'For muscle gain, the target should be above your weight now.';
    }
    if (id === 'activity' && (!d.dayJob || !d.experience)) return 'Answer both of the choices on this screen.';
    if (id === 'routine' && days.length < wanted) return `Choose at least ${wanted} training days. You asked for ${wanted} session${wanted === 1 ? '' : 's'} a week.`;
    return '';
  };
  const buddy = who ?? prefs.guide();
  // The Enhanced journey already has its coach; there is no drawn buddy or shade to pick.
  const [aiId, setAiId] = useState(() => aiCoach()?.id);
  const problemWithBuddy = aiId ? '' : !who ? 'Choose your training buddy.' : !skin ? 'Pick a shade for your buddy.' : '';
  const next = () => { if (id === 'welcome' && problemWithBuddy) return setError(problemWithBuddy); const p = problem(); if (p) setError(p); else { setError(''); setStep(step + 1); } };
  const skip = () => { if (!old) prefs.setTourDue(true); void patchState({ profile: state.profile ?? null }); onDone(); };
  const finish = async () => {
    if (!profile) return;
    try {
      if (!old) prefs.setTourDue(true);
      await applyProfile(profile, { sore, schedule: changed, days });
      await patchState({ stepGoal, sleepGoal: sleepGoalFor(sleepGoal, profile.age) });
      if (profile.eating !== 'open' && !guard(profile).noFasting) await patchState({ eating: times });
      fanfare();
      onDone();
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}`);
    }
  };
  const restore = async (file: File) => {
    try {
      await restoreBackup(parseBackup(await file.text()));
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const toggle = (key: 'health', v: string) => set({ [key]: d[key]!.includes(v) ? d[key]!.filter((x) => x !== v) : [...d[key]!, v] });

  const heading = (title: string, why: ReactNode) => (
    <header>
      <h1 className="text-3xl font-black tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">{why}</p>
    </header>
  );
  const t = profile ? targets(profile, { shares: dietShares(genetics, profile) }) : null;

  const name = d.name?.trim();
  // What the guide says on each screen, reacting to the answers as they arrive.
  const says: Record<Exclude<(typeof ALL_STEPS)[number], 'welcome'>, [Pose, string]> = {
    you: ['point', `Now one of you${name ? `, ${name}` : ''}, so it is easy to tell us apart.`],
    health: ['care', d.health!.length ? 'Noted. That changes what is safe to suggest, and I will stick to it.' : `Good to have you${name ? `, ${name}` : ''}. Safety sets the limits, so we start there.`],
    about: ['point', 'Now a little about you, not a template.'],
    goal: ['cheer', d.goal ? `"${GOALS[d.goal].label}". Good. We will pace it so it lasts.` : 'Pick the one that matters now. You can change it when life does.'],
    activity: ['point', sore.length ? 'We train around a niggle, not through it.' : 'Count the whole week, not your best week.'],
    eating: ['rest', 'Fasting is a tool, not a badge. Choose what you can keep doing.'],
    routine: ['care', 'Recovery is where the training pays off, so sleep shapes the plan.'],
    plan: ['cheer', `That is your baseline${name ? `, ${name}` : ''}. Now we learn from what really happens.`],
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {step > 0 && (
        <div className="mb-4 flex items-center gap-3">
          <button type="button" aria-label="Back" onClick={() => { setError(''); setStep(step - 1); }} className="-ml-2 h-11 w-11 text-2xl text-muted">‹</button>
          <div role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={STEPS.length - 1} aria-valuenow={step} className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised"><div className="fab h-full rounded-full transition-all duration-500 motion-reduce:transition-none" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></div>
          <span className="text-xs text-muted tabular-nums">{step} of {STEPS.length - 1}</span>
        </div>
      )}

      <div ref={slide} className="flex-1 space-y-4">
        {id !== 'welcome' && <GuideSays key={id} who={buddy} pose={says[id][0]}>{says[id][1]}</GuideSays>}
        {id === 'welcome' && (
          <>
            <Brand className="text-3xl" />
            {heading(old ? 'Update your plan' : 'Your biology. Your plan.', old ? 'Change any answer. Your targets update to match.' : 'Turn your own body, habits and data into calm daily decisions, in a tool you completely own.')}
            {!old && (
              <ul className="grid grid-cols-2 gap-2">
                {PRINCIPLES.map(([title, text, icon, tone]) => <li key={title} className="card rounded-3xl border border-line bg-surface p-3"><Icon name={icon} className={`h-5 w-5 ${tone}`} /><p className={`mt-2 text-sm font-black ${tone}`}>{title}</p><p className="mt-1 text-xs text-muted">{text}</p></li>)}
              </ul>
            )}
            {aiId && (
              <div>
                <p className="mb-2 text-sm font-bold">Your coach</p>
                <CoachGrid chosen={aiId} onPick={(id) => { prefs.setAiCoach(id); setAiId(id); }} />
              </div>
            )}
            {!aiId && (
            <div>
              <p className="mb-2 text-sm font-bold">Who would you like alongside you?</p>
              <div role="radiogroup" aria-label="Your guide" className="grid grid-cols-2 gap-2">
                {(Object.keys(GUIDES) as GuideName[]).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={who === k} onClick={() => { setWho(k); prefs.setGuide(k); setError(''); }} className={`flex flex-col items-center rounded-2xl border p-2 ${who === k ? 'border-volt bg-volt/10' : 'border-line bg-surface'}`}>
                    <Guide who={k} pose={who === k ? 'wave' : 'rest'} skin={skin} silhouette={who !== k || !skin} className="h-44 w-[8.25rem]" />
                    <Icon name={k === 'maya' ? 'female' : 'male'} className={`h-5 w-5 ${who === k ? 'text-volt' : 'text-muted'}`} />
                    <span className="text-sm font-bold">{GUIDES[k].name}{who === k && ' ✓'}<span className="sr-only">, {k === 'maya' ? 'female' : 'male'}</span></span>
                  </button>
                ))}
              </div>
              {who && (
                <div className="art-pop mt-3">
                  <p id="shade-label" className="mb-2 text-sm font-bold">Choose {GUIDES[who].name}'s shade</p>
                  <div role="radiogroup" aria-labelledby="shade-label" className="grid grid-cols-5 justify-items-center gap-2">
                    {SHADES.map(([label, hex]) => (
                      <button key={hex} type="button" role="radio" aria-checked={skin === hex} aria-label={label} onClick={() => { setSkin(hex); prefs.setSkin(hex); setError(''); }} style={{ background: hex }} className={`h-11 w-11 rounded-full border border-line ${skin === hex ? 'ring-2 ring-volt ring-offset-2 ring-offset-bg' : ''}`} />
                    ))}
                  </div>
                </div>
              )}
            </div>
            )}
            <p className="text-xs text-muted">About two minutes. We only ask what changes your plan. Figures are estimates for guidance, not medical advice.</p>
            <Field label="What should we call you? (optional)"><input autoComplete="given-name" value={d.name ?? ''} onChange={(e) => set({ name: e.target.value })} /></Field>
            {!old && (
              <label className="block text-sm link">
                I have a backup to restore
                <input type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
              </label>
            )}
          </>
        )}

        {id === 'you' && (
          <>
            {heading('Your picture', 'It sits top right, so you can see at a glance that this is yours.')}
            <MePicker name={name} />
          </>
        )}

        {id === 'about' && (
          <>
            {heading('About you', noBody ? 'Only what changes your plan. We will not ask for your height or weight.' : 'These four figures estimate the energy your body uses at rest.')}
            <Group icon="weight" tone="text-body" title={noBody ? 'You' : 'Your body'}>
            <div>
              <p className="mb-1 text-xs font-semibold text-muted">{noBody ? 'Sex' : 'Sex (used only in the energy formula)'}</p>
              <Segmented label="Sex" options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unsaid', label: 'Rather not say' }]} value={d.sex} onChange={(sex) => set({ sex })} />
            </div>
            <NumberInput label="Age" value={age} onChange={(v) => { setAge(v); setError(''); }} />
            {!noBody && (
              <>
            <Segmented label="Units" options={[{ value: 1, label: 'kg and cm' }, { value: 0, label: 'st, lb and ft' }]} value={metric ? 1 : 0} onChange={(v) => setMetric(v === 1)} />
            <Measure key={`w${metric}`} label="Weight" metric={metric} value={d.weightKg} onChange={(weightKg) => set({ weightKg })} />
            <Measure key={`h${metric}`} label="Height" metric={metric} value={d.heightCm} onChange={(heightCm) => set({ heightCm })} />
              </>
            )}
            </Group>
          </>
        )}

        {id === 'health' && (
          <>
            {heading('A quick health check', 'Some eating advice is not safe for everyone. Tick anything that applies, so we leave it out.')}
            <div className="card space-y-2 rounded-3xl border border-line bg-surface p-4">{HEALTH.map(([key, label]) => <Toggle key={key} label={label} checked={d.health!.includes(key)} onChange={() => toggle('health', key)} />)}</div>
            <p className="text-sm text-muted">None of these? Just continue.</p>
            {g.reasons.map((r) => <Banner key={r} tone="info" title={r} />)}
          </>
        )}

        {id === 'goal' && (
          <>
            {heading('What matters most?', 'Pick one main goal. It decides how much you eat and how much protein you need.')}
            <div role="radiogroup" aria-label="Main goal" className="space-y-2">
              {(Object.keys(GOALS) as Goal[]).filter((k) => !(g.noDeficit && k === 'lose')).map((k) => <Choice key={k} on={d.goal === k} title={GOALS[k].label} hint={GOALS[k].blurb} onClick={() => set({ goal: k, targetKg: k === d.goal ? d.targetKg : undefined })} />)}
            </div>
            {(d.goal === 'lose' || d.goal === 'muscle') && !g.noDeficit && (
              <Measure key={`t${metric}${d.goal}`} label="Target weight" metric={metric} value={d.targetKg} onChange={(targetKg) => set({ targetKg })} />
            )}
            {d.goal === 'lose' && !g.noDeficit && (
              <div>
                <p className="mb-1 text-xs font-semibold text-muted">How fast?</p>
                <Segmented label="Pace" options={PACES.map((p, i) => ({ value: p, label: ['Gentle', 'Steady', 'Faster'][i] }))} value={d.pace} onChange={(pace) => set({ pace })} />
                <p className="mt-1 text-xs text-muted">About {((d.pace! / 100) * (d.weightKg ?? 0)).toFixed(1)} kg a week. Slower is easier to keep up and protects muscle.</p>
              </div>
            )}
          </>
        )}

        {id === 'activity' && (
          <>
            {heading('How you move', 'This estimates what you burn on top of resting.')}
            <Group icon="steps" tone="text-accent2" title="Everyday movement">
            <p className="text-xs font-semibold text-muted">A normal day, outside exercise</p>
            <Segmented label="Day job activity" options={Object.entries(DAY_JOB).map(([value, v]) => ({ value: value as Profile['dayJob'], label: v.label.replace('Mostly s', 'S').replace('On my feet a lot', 'On my feet').replace('Physical work', 'Physical') }))} value={d.dayJob} onChange={(dayJob) => set({ dayJob })} />
            <p className="text-xs font-semibold text-muted">Daily step goal</p>
            <StepSlider value={stepGoal} onChange={setStepGoal} />
            </Group>
            <Group icon="training" tone="text-train" title="Exercise">
            <p className="text-xs font-semibold text-muted">Sessions a week</p>
            <Segmented label="Sessions a week" options={[0, 1, 2, 3, 4, 5, 6, 7]} value={d.sessions} onChange={(sessions) => set({ sessions })} />
            <p className="text-xs font-semibold text-muted">Typical session, in minutes</p>
            <Segmented label="Minutes per session" options={[30, 45, 60, 90, 120].map((m) => ({ value: m, label: m === 120 ? '2 h+' : `${m}` }))} value={d.minutes} onChange={(minutes) => set({ minutes })} />
            <p className="text-xs font-semibold text-muted">Training experience</p>
            <Segmented label="Experience" options={[{ value: 'new', label: 'New' }, { value: 'regular', label: 'Regular' }, { value: 'experienced', label: 'Years' }]} value={d.experience} onChange={(experience) => set({ experience })} />
            </Group>
            <Group icon="weight" tone="text-body" title="Anything sore?">
              <p className="text-xs text-muted">Tap all that apply and we will suggest kinder exercises.</p>
              <JointPicker value={sore} onToggle={(j) => setSore((all) => (all.includes(j) ? all.filter((x) => x !== j) : [...all, j]))} />
            </Group>
          </>
        )}

        {id === 'eating' && (
          <>
            {heading('How you eat', 'Fasting is optional. It does not make a calorie target unnecessary, and many people do better without it.')}
            <div role="radiogroup" aria-label="Eating pattern" className="space-y-2">
              <Choice on={d.eating === 'open' || !!g.noFasting} title="Regular meals" hint="No fasting. Eat when it suits you." onClick={() => set({ eating: 'open' })} />
              {!g.noFasting && (
                <>
                  <Choice on={d.eating === '16:8'} title="16:8" hint="Eat within eight hours, such as midday to 8pm." onClick={() => set({ eating: '16:8' })} />
                  <Choice on={d.eating === '18:6'} title="18:6" hint="Eat within six hours. Harder to fit in your protein." onClick={() => set({ eating: '18:6' })} />
                  {d.experience === 'experienced' && <Choice on={d.eating === 'programme'} title="Full programme" hint="Adds one-meal days and a 36 to 40 hour fast. Only for experienced, healthy adults." onClick={() => set({ eating: 'programme' })} />}
                </>
              )}
            </div>
            {d.eating !== 'open' && !g.noFasting && <div className="rounded-2xl border border-line bg-raised p-3"><EatingFields value={times} onChange={setTimes} /></div>}
            <p className="text-xs font-semibold text-muted">Any allergies or intolerances? We will warn you when a scanned product lists them.</p>
            <DietPicker value={d.diet} onChange={(diet) => set({ diet })} />
            <ReportUpload warnFigures={noBody} onUse={(keys) => setD((x) => ({ ...x, allergens: [...new Set([...(x.allergens ?? []), ...keys])] }))} />
            <AllergyPicker value={d.allergens!} onChange={(allergens) => set({ allergens })} />
          </>
        )}

        {id === 'routine' && (
          <>
            {heading('Your routine', 'Two things to set: when your day ends, and which days you train.')}
            <Group icon="sleep" tone="text-body" title="Sleep">
              <Field label="When do you usually go to sleep? Night shifts are fine."><input type="time" value={d.bedtime} onChange={(e) => e.target.value && set({ bedtime: e.target.value })} /></Field>
              <p className="text-xs text-muted">Used to time your evening reminders and to know when your day is over.</p>
              <SleepTarget value={sleepGoalFor(sleepGoal, num(age))} age={num(age)} onChange={setSleepGoal} />
              <SleepQuestions value={d.sleep} onChange={(sleep) => set({ sleep })} />
              <p className="text-xs text-muted">Optional. You can turn on screens-off and last-drink reminders after setup.</p>
              {sleepAdvice(d.sleep).length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{sleepAdvice(d.sleep).map((t) => <li key={t}>{t}</li>)}</ul>}
            </Group>
            {profile && (
              <Group icon="training" tone="text-train" title="Your training week">
                <p className="text-sm">{wanted
                  ? `Tap a day to switch it between training and rest. Choose at least ${wanted}, to match the ${wanted} session${wanted === 1 ? '' : 's'} you asked for.`
                  : 'You asked for no sessions. Tap any day you would like to train.'}</p>
                <TrainingWeek week={Array.from({ length: 7 }, (_, i) => (changed ? kindOf(buildSchedule(profile, 'open', days)[i].session) : kindOf(current[i])))} onToggle={toggleDay} />
                <p role="status" className={`text-sm font-bold ${days.length < wanted ? 'text-warn' : 'text-volt'}`}>
                  {days.length < wanted ? `${days.length} chosen: ${wanted - days.length} more to go.` : `${days.length} training day${days.length === 1 ? '' : 's'}, ${7 - days.length} for rest.`}
                </p>
                <p className="text-xs text-muted">{fresh ? 'You can change any day later in your account.' : changed ? 'These replace the sessions in your plan. Nothing you have logged changes.' : 'This is your current plan. It stays as it is unless you change a day.'}</p>
              </Group>
            )}
          </>
        )}

        {id === 'plan' && profile && t && (
          <>
            {heading(`${profile.name ? `${profile.name}, here` : 'Here'} is your starting plan`, g.hideNumbers ? 'Training, sleep and water, with no figures about your body.' : 'An estimate to begin with. Watch your weight trend for two to three weeks and adjust if it is not moving as expected.')}
            {g.hideNumbers ? <Banner tone="info" title="Calorie and macro targets are hidden"><p>You can still keep a food diary. Please plan meals with your clinician.</p></Banner> : (
              <>
                <div className="text-center">
                  <div className="fab enter-fade mx-auto h-48 w-48 rounded-full p-3">
                    <p className="flex h-full w-full flex-col items-center justify-center rounded-full bg-bg">
                      <span className="text-4xl font-black tabular-nums">{t.kcal.toLocaleString('en-GB')}</span>
                      <span className="text-sm text-muted">kcal a day</span>
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-muted">On an average day. Within about 100 either way is on target.</p>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  {([['Protein', t.protein], ['Carbs', t.carbs], ['Fat', t.fat]] as const).map(([k, v]) => <div key={k} className="rounded-xl bg-surface p-3"><dt className="text-xs text-muted">{k}</dt><dd className="text-xl font-black">{v}g</dd></div>)}
                </dl>
                {Object.values(dietShares(genetics, profile)).some(Boolean) && <p className="text-center text-xs text-muted">Some of these limits come from your DNA report.</p>}
                <div className="rounded-2xl bg-surface p-4 text-sm">
                  <p className="font-bold">How we got there</p>
                  <dl className="mt-1 space-y-1">
                    {([['At rest', t.resting], ['Daily life (NEAT)', t.daily], ['Exercise, averaged', t.exercise], [t.adjustment < 0 ? 'Fat loss cut' : 'Goal surplus', t.adjustment]] as const).filter(([, v]) => v !== 0).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="flex items-center gap-1.5 text-muted">{k}{k.includes('NEAT') && <InfoButton topic="neat" />}</dt><dd className="tabular-nums">{v > 0 ? '+' : '−'}{Math.abs(v).toLocaleString('en-GB')}</dd></div>)}
                  </dl>
                  {t.floored && <p className="mt-2 text-warn">We have not gone lower than this. Eating less than this is not advisable without supervision.</p>}
                </div>
                <p className="text-sm text-muted">Daily guides: fibre {t.fibre}g or more, saturated fat under {t.satFat}g, total sugars under {t.sugar}g, salt under {t.salt}g.</p>
              </>
            )}
            <div className="rounded-2xl bg-surface p-4 text-sm">
              <p className="font-bold">How it works day to day</p>
              <ol className="mt-2 space-y-2">
                {DAILY.map(([title, text], i) => <li key={title} className="flex gap-3"><span aria-hidden className="fab flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-black text-on-volt">{i + 1}</span><span><span className="font-bold">{title}.</span> <span className="text-muted">{text}</span></span></li>)}
              </ol>
            </div>
            {g.reasons.map((r) => <Banner key={r} tone="info" title={r} />)}
            {profile.weightKg > 0 && bmi(profile.weightKg, profile.heightCm) < 18.5 && <Banner tone="warn" title="It is worth talking to your GP about your weight." />}
          </>
        )}
      </div>

      <div className="sticky bottom-0 mt-4 space-y-2 bg-bg py-2">
        {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
        <Button variant="primary" className="fab min-h-13 w-full !rounded-full text-base" onClick={id === 'plan' ? finish : next}>{id === 'plan' ? 'Start' : id === 'welcome' ? 'Get started' : 'Continue'}</Button>
        {id === 'welcome' && <Button className="w-full !rounded-full" onClick={skip}>{old ? 'Cancel' : 'Skip for now'}</Button>}
      </div>
    </main>
  );
}
