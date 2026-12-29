import { useState } from 'react';
import { useApp } from '../data';
import { db, saveDaily } from '../db';
import { Banner, Button, Card, Chip, Field, Modal, NumberInput, Segmented, Toggle, num, str } from '../components/ui';
import InfoButton from '../components/Info';
import FoodDiary from '../components/FoodDiary';
import { totals } from '../engine/food';
import { outliers } from '../engine/validation';
import { SYMPTOMS } from '../engine/symptoms';
import { dayPlan } from '../engine/plan';
import { hydrationDistortion } from '../engine/trends';
import { addDays, fmtDate } from '../engine/dates';
import type { Daily, Device, Intensity, Scan } from '../types';

export default function Log() {
  const { today, daily } = useApp();
  const [date, setDate] = useState(today);
  const [device, setDevice] = useState<Device>('Hume');
  const hasLog = daily.some((d) => d.date === date);
  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Log</h1>
        <p className="text-sm text-muted">Food, weight and training.</p>
      </header>
      <Segmented label="Day" options={[{ value: today, label: 'Today' }, { value: addDays(today, -1), label: 'Yesterday' }]} value={date} onChange={setDate} />
      <Field label={`Entry date${date === today ? ' (today)' : ''}`}>
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      {!hasLog && date !== today && <p className="text-sm text-muted">No entry yet for {fmtDate(date)}.</p>}
      <FoodDiary key={`food-${date}`} date={date} />
      <Morning key={`scan-${date}`} date={date} device={device} onDevice={setDevice} />
      <SessionForm key={`session-${date}`} date={date} />
    </>
  );
}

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
  weight: str(s?.weightKg), bf: str(s?.bodyFatPct), lean: str(s?.leanMassKg), water: str(s?.bodyWaterPct), visceral: str(s?.visceralFat),
  postVoid: !!s?.postVoid, preFluid: !!s?.preFluid,
});

function Morning({ date, device, onDevice }: { date: string; device: Device; onDevice: (d: Device) => void }) {
  const { daily, scans, protocol, athlete, state } = useApp();
  const extras = state.extras !== false;
  const d = daily.find((x) => x.date === date);
  const stored = (dev: Device) => scans.find((x) => x.date === date && x.device === dev);
  const save = useGuardedSave();
  const [v, setV] = useState({
    hrv: str(d?.hrv), sleepH: str(d?.sleepMin == null ? undefined : Math.floor(d.sleepMin / 60)), sleepM: str(d?.sleepMin == null ? undefined : d.sleepMin % 60),
    score: str(d?.sleepScore), rhr: str(d?.rhr),
  });
  // Each device keeps its own draft, so switching toggles never loses what was typed.
  const [bodies, setBodies] = useState(() => ({ Hume: toBody(stored('Hume')), BioAge: toBody(stored('BioAge')) }));
  const body = bodies[device];
  const [lumen, setLumen] = useState(d?.lumen);
  const [symptoms, setSymptoms] = useState<string[]>(d?.symptoms ?? []);
  const set = (k: keyof typeof v) => (value: string) => { setV((x) => ({ ...x, [k]: value })); save.clear(); };
  const setBody = (patch: Partial<typeof body>) => { setBodies((all) => ({ ...all, [device]: { ...all[device], ...patch } })); save.clear(); };
  const distortion = hydrationDistortion(scans, date, athlete.hydration.alertBelowPct);

  const submit = () => {
    const sleepMin = v.sleepH || v.sleepM ? (num(v.sleepH) ?? 0) * 60 + (num(v.sleepM) ?? 0) : undefined;
    const patch: Partial<Daily> = { hrv: num(v.hrv), sleepMin, sleepScore: num(v.score), rhr: num(v.rhr), lumen, symptoms: symptoms.length ? symptoms : undefined };
    const puts: Scan[] = [];
    const deletes: Device[] = [];
    for (const dev of DEVICES) {
      const b = bodies[dev];
      const values = { weightKg: num(b.weight), bodyFatPct: num(b.bf), leanMassKg: num(b.lean), bodyWaterPct: num(b.water), visceralFat: num(b.visceral) };
      if (Object.values(values).every((x) => x == null)) {
        if (stored(dev)) deletes.push(dev);
        continue;
      }
      if (extras && !(b.postVoid && b.preFluid)) return save.fail(`${dev}: tick both Clean Scan boxes (post-void and pre-fluid) before saving body readings.`);
      puts.push(JSON.parse(JSON.stringify({ date, device: dev, postVoid: true, preFluid: true, ...values })));
    }
    const issues = [...outliers(patch, null, scans, protocol), ...puts.flatMap((p) => outliers({}, p, scans, protocol).map((m) => `${p.device}: ${m}`))];
    save.attempt(issues, async () => {
      await saveDaily(date, patch);
      await db.scans.bulkPut(puts);
      for (const dev of deletes) await db.scans.delete([date, dev]);
    });
  };

  return (
    <Card title={extras ? 'Morning check-in' : 'Weight and sleep'} info="checkin">
      {!extras && (
        <>
          <NumberInput label="Weight this morning (kg)" value={body.weight} onChange={(weight) => setBody({ weight })} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <NumberInput label="Sleep (hours)" value={v.sleepH} onChange={set('sleepH')} />
            <NumberInput label="(minutes)" value={v.sleepM} onChange={set('sleepM')} />
          </div>
          <details className="mt-2 text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">More: heart readings and symptoms</summary>
            <div className="grid grid-cols-2 gap-3">
              <NumberInput label="Heart rate variability (ms)" value={v.hrv} onChange={set('hrv')} />
              <NumberInput label="Resting heart rate" value={v.rhr} onChange={set('rhr')} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {SYMPTOMS.filter((x) => x.key !== 'jaw').map((x) => (
                <Chip key={x.key} on={symptoms.includes(x.key)} onClick={() => setSymptoms((all) => (all.includes(x.key) ? all.filter((k) => k !== x.key) : [...all, x.key]))}>{x.label}</Chip>
              ))}
            </div>
          </details>
          <Button variant="primary" className="mt-3 w-full" onClick={submit}>Save</Button>
          {save.ui}
        </>
      )}
      {extras && (
        <>
      <div className="grid grid-cols-2 gap-3">
        <NumberInput label="HRV (ms)" value={v.hrv} onChange={set('hrv')} />
        <NumberInput label="Resting HR (bpm)" value={v.rhr} onChange={set('rhr')} />
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="Sleep (h)" value={v.sleepH} onChange={set('sleepH')} />
          <NumberInput label="(min)" value={v.sleepM} onChange={set('sleepM')} />
        </div>
        <NumberInput label="Sleep score" value={v.score} onChange={set('score')} />
      </div>
      <p className="mt-3 mb-1 text-xs font-semibold text-muted">Lumen level (optional)</p>
      <Segmented label="Lumen level" options={[1, 2, 3, 4, 5]} value={lumen} onChange={(n) => setLumen(n === lumen ? undefined : n)} />
      <p className="mt-3 mb-1 text-xs font-semibold text-muted">Symptoms</p>
      <div className="flex flex-wrap gap-2">
        {SYMPTOMS.map((x) => (
          <Chip key={x.key} on={symptoms.includes(x.key)} onClick={() => setSymptoms((all) => (all.includes(x.key) ? all.filter((k) => k !== x.key) : [...all, x.key]))}>{x.label}</Chip>
        ))}
      </div>

      <div className="mt-5 mb-2 flex items-center gap-1.5 border-t border-line pt-4">
        <h3 className="text-sm font-bold uppercase">Clean Scan</h3>
        <InfoButton topic="cleanScan" />
      </div>
      <Segmented label="Scan device" options={[{ value: 'Hume', label: 'Hume Pod (daily)' }, { value: 'BioAge', label: 'BioAge (periodic)' }]} value={device} onChange={onDevice} />
      <div className="my-2">
        <Toggle label="Post-First Void" checked={body.postVoid} onChange={(x) => setBody({ postVoid: x })} />
        <Toggle label="Pre-Fluid (Dry Scan)" checked={body.preFluid} onChange={(x) => setBody({ preFluid: x })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberInput label="Weight (kg)" value={body.weight} onChange={(weight) => setBody({ weight })} />
        <NumberInput label="Body fat (%)" value={body.bf} onChange={(bf) => setBody({ bf })} />
        <NumberInput label="Lean mass (kg)" value={body.lean} onChange={(lean) => setBody({ lean })} />
        <NumberInput label="Body water (%)" value={body.water} onChange={(water) => setBody({ water })} />
        <NumberInput label="Visceral fat" value={body.visceral} onChange={(visceral) => setBody({ visceral })} />
      </div>
      {distortion && <div className="mt-3"><Banner tone="info" title="Intracellular Dehydration Distortion"><p>Do not panic; rehydrate and re-check after refeed.</p></Banner></div>}
      <Button variant="primary" className="mt-4 w-full" onClick={submit}>Save check-in and scan</Button>
      {save.ui}
        </>
      )}
    </Card>
  );
}

function SessionForm({ date }: { date: string }) {
  const { daily, scans, protocol, state, today } = useApp();
  const extras = state.extras !== false;
  const d = daily.find((x) => x.date === date);
  const save = useGuardedSave();
  const plan = dayPlan(date, { state, protocol, today });
  const [intensity, setIntensity] = useState<Intensity | 'none' | undefined>(d?.intensity);
  const [sessionType, setSessionType] = useState(d?.sessionType ?? plan.sessionKey);
  const [maxHr, setMaxHr] = useState(str(d?.maxHr));
  const [sauna, setSauna] = useState(str(d?.saunaMin));
  const [pulsio, setPulsio] = useState(!!d?.pulsio);
  const [highSweat, setHighSweat] = useState(d?.highSweat);
  const [adherence, setAdherence] = useState(d?.adherence);
  const [calories, setCalories] = useState(str(d?.calories));
  const [protein, setProtein] = useState(str(d?.proteinG));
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
      highSweat: highSweat ?? d?.highSweat, adherence, calories: num(calories), proteinG: num(protein), notes: notes.trim() || undefined,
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
        <NumberInput label="Sauna (min)" value={sauna} onChange={setSauna} />
        <NumberInput label="Total calories (kcal)" value={calories} onChange={setCalories} />
        <NumberInput label="Protein (g)" value={protein} onChange={setProtein} />
          </>
        )}
      </div>
      {extras && (
        <>
      {!!d?.foods?.length && <Button className="mt-2 w-full" onClick={() => { const t = totals(d.foods); setCalories(String(t.kcal)); setProtein(String(t.protein)); save.clear(); }}>Copy totals from food diary</Button>}
      <div className="mt-2">
        <Toggle label="Pulsio compression flush" checked={pulsio} onChange={setPulsio} />
        <Toggle label="High-sweat session" checked={highSweat ?? !!d?.highSweat} onChange={setHighSweat} />
      </div>
        </>
      )}
      <p className="mt-2 mb-1 text-xs font-semibold text-muted">Diet adherence</p>
      <Segmented label="Diet adherence" options={['Yes', 'Kinda', 'No'] as const} value={adherence} onChange={setAdherence} />
      <div className="mt-3">
        <Field label="Notes"><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <Button variant="primary" className="mt-4 w-full" onClick={submit}>Save session and day</Button>
      {save.ui}
    </Card>
  );
}
