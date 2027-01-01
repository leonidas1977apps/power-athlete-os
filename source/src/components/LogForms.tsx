import { hidesNumbers, recoveryReminders } from '../engine/targets';
import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { Banner, Button, Card, Chip, Field, Modal, NumberInput, Segmented, Toggle, num, str } from './ui';
import InfoButton from './Info';
import { totals } from '../engine/food';
import { outliers } from '../engine/validation';
import { SYMPTOMS } from '../engine/symptoms';
import { dayPlan } from '../engine/plan';
import { hydrationDistortion } from '../engine/trends';
import { addDays, fmtSleep } from '../engine/dates';
import type { Daily, Device, Intensity, Scan } from '../types';

/** Saves straight away unless something looks like a typo, then asks "Confirm or Fix". */
function useGuardedSave() {
  const [pending, setPending] = useState<{ issues: string[]; run: () => Promise<void> } | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const commit = async (run: () => Promise<void>) => {
    setPending(null);
    try {
      await run();
      setStatus({ ok: true, text: 'Saved on this device.' });
    } catch (e) {
      setStatus({ ok: false, text: `Not saved: ${(e as Error).message}` });
    }
  };
  return {
    attempt: (issues: string[], run: () => Promise<void>) => (issues.length ? setPending({ issues, run }) : void commit(run)),
    fail: (text: string) => setStatus({ ok: false, text }),
    clear: () => setStatus(null),
    ui: (
      <>
        {status && <p role="status" className={`mt-2 text-sm font-semibold ${status.ok ? 'text-volt' : 'text-critical'}`}>{status.ok ? '✓' : '■'} {status.text}</p>}
        {pending && (
          <Modal title="Confirm or Fix" actions={<><Button variant="primary" onClick={() => setPending(null)}>Fix</Button><Button onClick={() => commit(pending.run)}>Confirm and save</Button></>}>
            {pending.issues.map((i) => <p key={i}>▲ {i}</p>)}
          </Modal>
        )}
      </>
    ),
  };
}

const DEVICES: Device[] = ['Hume', 'BioAge'];
const toBody = (s?: Scan) => ({
  weight: str(s?.weightKg), bf: str(s?.bodyFatPct), lean: str(s?.leanMassKg), water: str(s?.bodyWaterPct), visceral: str(s?.visceralFat), fat: str(s?.fatMassKg), muscle: str(s?.muscleKg), ecw: str(s?.ecwL), icw: str(s?.icwL),
  postVoid: !!s?.postVoid, preFluid: !!s?.preFluid,
});

export function Morning({ date, device, onDevice }: { date: string; device: Device; onDevice: (d: Device) => void }) {
  const { daily, scans, protocol, athlete, state, today } = useApp();
  const extras = state.extras !== false;
  const d = daily.find((x) => x.date === date);
  const stored = (dev: Device, on = date) => scans.find((x) => x.date === on && x.device === dev);
  const save = useGuardedSave();
  const [v, setV] = useState({
    hrv: str(d?.hrv), sleepH: str(d?.sleepMin == null ? undefined : Math.floor(d.sleepMin / 60)), sleepM: str(d?.sleepMin == null ? undefined : d.sleepMin % 60),
    score: str(d?.sleepScore), rhr: str(d?.rhr), charge: str(d?.charge),
    rem: str(d?.remSleepMin), deep: str(d?.deepSleepMin), restful: str(d?.restfulSleepMin),
  });
  const fromSync = d?.sleepFrom === 'google' || d?.hrvFrom === 'google';
  // Each device keeps its own draft, so switching toggles never loses what was typed.
  const [bodies, setBodies] = useState(() => ({ Hume: toBody(stored('Hume')), BioAge: toBody(stored('BioAge')) }));
  const body = bodies[device];
  // A weigh-in is filed under its own day and time, which start as the day being logged and now.
  const now = () => new Date().toTimeString().slice(0, 5);
  const [bodyDate, setBodyDate] = useState(date);
  const [time, setTime] = useState(() => DEVICES.map((dev) => stored(dev)?.time).find(Boolean) ?? now());
  const [typed, setTyped] = useState(false);
  const [lumen, setLumen] = useState(d?.lumen);
  const [symptoms, setSymptoms] = useState<string[]>(d?.symptoms ?? []);
  const set = (k: keyof typeof v) => (value: string) => { setV((x) => ({ ...x, [k]: value })); save.clear(); };
  const moveBody = (on: string) => {
    setBodyDate(on);
    save.clear();
    // Readings already saved for that day are shown, so they are never written over unseen. Otherwise what was typed moves with the date.
    const there = DEVICES.some((dev) => stored(dev, on));
    if (there || !typed) { setBodies({ Hume: toBody(stored('Hume', on)), BioAge: toBody(stored('BioAge', on)) }); setTyped(false); }
    setTime(DEVICES.map((dev) => stored(dev, on)?.time).find(Boolean) ?? time);
  };
  const setBody = (patch: Partial<typeof body>) => { setTyped(true); setBodies((all) => ({ ...all, [device]: { ...all[device], ...patch } })); save.clear(); };
  // Sleep synced while this form is open shows in it, so saving does not wipe it.
  useEffect(() => {
    if (d?.sleepFrom !== 'google') return;
    setV((x) => ({ ...x, sleepH: str(Math.floor((d.sleepMin ?? 0) / 60)), sleepM: str((d.sleepMin ?? 0) % 60), rem: str(d.remSleepMin), deep: str(d.deepSleepMin) }));
  }, [d?.sleepFrom, d?.sleepMin, d?.remSleepMin, d?.deepSleepMin]);
  useEffect(() => { if (d?.hrvFrom === 'google') setV((x) => ({ ...x, hrv: str(d.hrv) })); }, [d?.hrvFrom, d?.hrv]);
  const distortion = hydrationDistortion(scans, date, athlete.hydration.alertBelowPct);

  // With no total typed, the stages add up to one.
  const stages = (num(v.rem) ?? 0) + (num(v.deep) ?? 0) + (num(v.restful) ?? 0);
  const sleepMin = v.sleepH || v.sleepM ? (num(v.sleepH) ?? 0) * 60 + (num(v.sleepM) ?? 0) : stages || undefined;
  // Weight and body composition are not asked for after an eating disorder history.
  const composition = !hidesNumbers(state.profile);
  const field = (k: keyof typeof v, label: string) => <NumberInput label={label} value={v[k]} onChange={set(k)} />;
  const bodyField = (k: 'bf' | 'fat' | 'muscle' | 'ecw' | 'icw', label: string) => <NumberInput label={label} value={body[k]} onChange={(x) => setBody({ [k]: x })} />;
  const sleepStages = (
    <>
      <p className="mt-3 mb-1 text-xs font-semibold text-muted">Sleep stages, in minutes (optional)</p>
      <div className="grid grid-cols-3 gap-2">{field('rem', 'REM')}{field('deep', 'Deep')}{field('restful', 'Restful')}</div>
      {stages > 0 && sleepMin != null && sleepMin > stages && <p className="mt-1 text-xs text-muted">Light sleep or awake: {fmtSleep(sleepMin - stages)}, worked out from your total.</p>}
    </>
  );
  const charge = (
    <div className="mt-3">
      {field('charge', 'Readiness score, 0 to 100 (optional)')}
      <p className="mt-1 text-xs text-muted">From your watch or ring, such as Amazfit HybridCharge. It steers what to train today.</p>
    </div>
  );
  const moreBody = <>{bodyField('fat', 'Fat mass (kg)')}{bodyField('muscle', 'Skeletal muscle (kg)')}{bodyField('ecw', 'Extracellular water (L)')}{bodyField('icw', 'Intracellular water (L)')}</>;

  const submit = () => {
    const patch: Partial<Daily> = { remSleepMin: num(v.rem), deepSleepMin: num(v.deep), restfulSleepMin: num(v.restful), charge: num(v.charge), hrv: num(v.hrv), sleepMin, sleepScore: num(v.score), rhr: num(v.rhr), lumen, symptoms: symptoms.length ? symptoms : undefined };
    // Sleep changed by hand is yours from then on, and a later sync leaves it alone.
    if (sleepMin !== d?.sleepMin || num(v.rem) !== d?.remSleepMin || num(v.deep) !== d?.deepSleepMin) { patch.sleepFrom = undefined; patch.sleepTrack = undefined; }
    if (num(v.hrv) !== d?.hrv) patch.hrvFrom = undefined;
    const puts: Scan[] = [];
    const deletes: Device[] = [];
    // With body figures out of sight, stored readings are left exactly as they are.
    for (const dev of composition ? DEVICES : []) {
      const b = bodies[dev];
      const values = { weightKg: num(b.weight), bodyFatPct: num(b.bf), leanMassKg: num(b.lean), bodyWaterPct: num(b.water), visceralFat: num(b.visceral), fatMassKg: num(b.fat), muscleKg: num(b.muscle), ecwL: num(b.ecw), icwL: num(b.icw) };
      if (Object.values(values).every((x) => x == null)) {
        if (stored(dev, bodyDate)) deletes.push(dev);
        continue;
      }
      if (extras && !(b.postVoid && b.preFluid)) return save.fail(`${dev}: under Weight, tick both boxes (after the toilet and before drinking) before saving.`);
      puts.push(JSON.parse(JSON.stringify({ date: bodyDate, time, device: dev, postVoid: true, preFluid: true, ...values })));
    }
    const issues = [...outliers(patch, null, scans, protocol), ...puts.flatMap((p) => outliers({}, p, scans, protocol).map((m) => `${p.device}: ${m}`))];
    save.attempt(issues, async () => {
      await saveDaily(date, patch);
      await db.scans.bulkPut(puts);
      for (const dev of deletes) await db.scans.delete([bodyDate, dev]);
    });
  };

  const heading = (title: string, note?: ReactNode) => (
    <div className="flex items-baseline gap-2">
      <h3 className="text-lg font-black">{title}</h3>
      {note}
    </div>
  );
  const symptomChips = (list: typeof SYMPTOMS) => (
    <div className="flex flex-wrap gap-2">
      {list.map((x) => (
        <Chip key={x.key} on={symptoms.includes(x.key)} onClick={() => setSymptoms((all) => (all.includes(x.key) ? all.filter((k) => k !== x.key) : [...all, x.key]))}>{x.label}</Chip>
      ))}
    </div>
  );

  return (
    <Card>
      <section aria-label="Sleep">
        {heading('Sleep', <InfoButton topic="checkin" />)}
        {fromSync && <p className="mt-1 text-sm text-muted">Sleep and heart readings came from Google Health. Change anything that is wrong and save.</p>}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <NumberInput label="Sleep (hours)" value={v.sleepH} onChange={set('sleepH')} />
          <NumberInput label="(minutes)" value={v.sleepM} onChange={set('sleepM')} />
        </div>
        {extras && <div className="mt-3">{field('score', 'Sleep score')}</div>}
        {sleepStages}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <NumberInput label="HRV (ms)" value={v.hrv} onChange={set('hrv')} />
          <NumberInput label="Resting HR (bpm)" value={v.rhr} onChange={set('rhr')} />
        </div>
        {charge}
        {extras ? (
          <>
            <p className="mt-3 mb-1 text-xs font-semibold text-muted">Lumen level (optional)</p>
            <Segmented label="Lumen level" options={[1, 2, 3, 4, 5]} value={lumen} onChange={(n) => setLumen(n === lumen ? undefined : n)} />
            <p className="mt-3 mb-1 text-xs font-semibold text-muted">Symptoms</p>
            {symptomChips(SYMPTOMS)}
          </>
        ) : (
          <>
            <p className="mt-3 mb-1 text-xs font-semibold text-muted">Symptoms (optional)</p>
            {symptomChips(SYMPTOMS.filter((x) => x.key !== 'jaw'))}
          </>
        )}
      </section>

      {composition && (
        <section aria-label="Weight" className="mt-5 border-t border-line pt-4">
          {heading('Weight', <span className="text-sm text-muted">Manual entry</span>)}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field label="Date"><input type="date" value={bodyDate} max={today} onChange={(e) => e.target.value && moveBody(e.target.value)} /></Field>
            <Field label="Time"><input type="time" value={time} onChange={(e) => { setTime(e.target.value); setTyped(true); save.clear(); }} /></Field>
          </div>
          {extras && (
            <>
              <div className="mt-3"><Segmented label="Scales used" options={[{ value: 'Hume', label: 'Hume Pod (daily)' }, { value: 'BioAge', label: 'BioAge (periodic)' }]} value={device} onChange={onDevice} /></div>
              <div className="my-2">
                <Toggle label="After the toilet (post-first void)" checked={body.postVoid} onChange={(x) => setBody({ postVoid: x })} />
                <Toggle label="Before drinking anything (pre-fluid)" checked={body.preFluid} onChange={(x) => setBody({ preFluid: x })} />
              </div>
            </>
          )}
          <div className="mt-3"><NumberInput label="Weight (kg)" value={body.weight} onChange={(weight) => setBody({ weight })} /></div>
          {extras ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {bodyField('bf', 'Body fat (%)')}
              <NumberInput label="Lean mass (kg)" value={body.lean} onChange={(lean) => setBody({ lean })} />
              <NumberInput label="Body water (%)" value={body.water} onChange={(water) => setBody({ water })} />
              <NumberInput label="Visceral fat" value={body.visceral} onChange={(visceral) => setBody({ visceral })} />
              {moreBody}
            </div>
          ) : (
            <details className="mt-2 text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-semibold">Body composition (optional)</summary>
              <div className="grid grid-cols-2 gap-3">{bodyField('bf', 'Body fat (%)')}{moreBody}</div>
            </details>
          )}
        </section>
      )}
      {distortion && <div className="mt-3"><Banner tone="info" title="Intracellular Dehydration Distortion"><p>Do not panic; rehydrate and re-check after refeed.</p></Banner></div>}
      <Button variant="primary" className="mt-4 w-full" onClick={submit}>Save</Button>
      {save.ui}
    </Card>
  );
}

/** A day's calories and protein as one figure each, for food counted somewhere else. It sits with the food. */
export function DayTotals({ date }: { date: string }) {
  const { daily, scans, protocol, state } = useApp();
  const d = daily.find((x) => x.date === date);
  const save = useGuardedSave();
  const [calories, setCalories] = useState(str(d?.calories));
  const [protein, setProtein] = useState(str(d?.proteinG));
  if (state.extras === false || hidesNumbers(state.profile)) return null;
  const submit = () => {
    const patch: Partial<Daily> = { calories: num(calories), proteinG: num(protein) };
    save.attempt(outliers(patch, null, scans, protocol), () => saveDaily(date, patch));
  };
  return (
    <Card title="Day totals" info="foodDiary">
      <p className="mb-2 text-xs text-muted">Only needed if you count food somewhere else, or want one figure for the day.</p>
      <div className="grid grid-cols-2 gap-3">
        <NumberInput label="Total calories (kcal)" value={calories} onChange={(v) => { setCalories(v); save.clear(); }} />
        <NumberInput label="Protein eaten (g)" value={protein} onChange={(v) => { setProtein(v); save.clear(); }} />
      </div>
      {!!d?.foods?.length && <Button className="mt-2 w-full" onClick={() => { const t = totals(d.foods); setCalories(String(t.kcal)); setProtein(String(t.protein)); save.clear(); }}>Copy totals from food diary</Button>}
      <Button variant="primary" className="mt-2 w-full" onClick={submit}>Save day totals</Button>
      {save.ui}
    </Card>
  );
}

export function SessionForm({ date }: { date: string }) {
  const { daily, scans, protocol, state, today } = useApp();
  const extras = state.extras !== false;
  const d = daily.find((x) => x.date === date);
  const save = useGuardedSave();
  const plan = dayPlan(date, { state, protocol, today });
  // Recovery fields appear only for routines you have added, or where the day already has one logged.
  const recovery = recoveryReminders(protocol.rehab.reminders, state.profile).join(' ');
  const [intensity, setIntensity] = useState<Intensity | 'none' | undefined>(d?.intensity);
  const [sessionType, setSessionType] = useState(d?.sessionType ?? plan.sessionKey);
  const [maxHr, setMaxHr] = useState(str(d?.maxHr));
  const [sauna, setSauna] = useState(str(d?.saunaMin));
  const [pulsio, setPulsio] = useState(!!d?.pulsio);
  const [highSweat, setHighSweat] = useState(d?.highSweat);
  const [adherence, setAdherence] = useState(d?.adherence);
  const [notes, setNotes] = useState(d?.notes ?? '');

  const neighbourHigh = [-1, 1].some((n) => daily.find((x) => x.date === addDays(date, n))?.intensity === 'H');
  const fasted = (date === today && !!state.activeFast) || plan.nutrition === 'fast';
  const warnings = [
    intensity === 'H' && neighbourHigh ? 'Back-to-back High days: hard sessions need 48 h between them.' : null,
    intensity === 'H' && fasted ? 'High intensity during an extended fast. Never pair the two.' : null,
  ].filter((x): x is string => !!x);

  const submit = () => {
    const patch: Partial<Daily> = {
      intensity, sessionType: intensity && intensity !== 'none' ? sessionType : undefined, maxHr: num(maxHr), saunaMin: num(sauna), pulsio: pulsio || undefined,
      highSweat: highSweat ?? d?.highSweat, adherence, notes: notes.trim() || undefined,
    };
    save.attempt([...outliers(patch, null, scans, protocol), ...warnings], () => saveDaily(date, patch));
  };

  return (
    <Card title="Session and day" info="session">
      <p className="mb-1 text-xs font-semibold text-muted">Training intensity</p>
      <Segmented label="Training intensity" options={[{ value: 'none', label: 'None' }, { value: 'L', label: 'Low' }, { value: 'M', label: 'Med' }, { value: 'H', label: 'High' }]} value={intensity} onChange={(x) => { setIntensity(x); save.clear(); }} />
      {warnings.map((w) => <div key={w} className="mt-2"><Banner tone="warn" title={w} /></div>)}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="Session">
            <select value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
              {Object.entries(protocol.sessions).map(([k, s]) => <option key={k} value={k}>{s.title}</option>)}
            </select>
          </Field>
        </div>
        {extras && (
          <>
        <NumberInput label="Max HR (bpm)" value={maxHr} onChange={setMaxHr} />
        {(/sauna/i.test(recovery) || !!d?.saunaMin) && <NumberInput label="Sauna (min)" value={sauna} onChange={setSauna} />}
          </>
        )}
      </div>
      {extras && (
        <>
      <div className="mt-2">
        {(/pulsio/i.test(recovery) || !!d?.pulsio) && <Toggle label="Pulsio compression flush" checked={pulsio} onChange={setPulsio} />}
        <Toggle label="High-sweat session" checked={highSweat ?? !!d?.highSweat} onChange={setHighSweat} />
      </div>
        </>
      )}
      <p className="mt-2 mb-1 text-xs font-semibold text-muted">Diet adherence</p>
      <Segmented label="Diet adherence" options={['Yes', 'Kinda', 'No'] as const} value={adherence} onChange={setAdherence} />
      <div className="mt-3">
        <Field label={`Notes (${notes.length} / 255)`}><textarea rows={5} maxLength={255} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <Button variant="primary" className="mt-4 w-full" onClick={submit}>Save session and day</Button>
      {save.ui}
    </Card>
  );
}
