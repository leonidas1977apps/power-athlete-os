import { DayTotals } from './LogForms';
import { useId, useRef, useState } from 'react';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { Sheet } from './Info';
import Scanner from './Scanner';
import FoodCamera from './FoodCamera';
import { Meter, useGoal } from './GoalMeter';
import Warnings from './Warnings';
import Icon, { type IconName } from './Icons';
import { Banner, Button, Card, Modal, NumberInput, Field, num, str } from './ui';
import { MACROS, flagFoods, scale, totals, type Draft } from '../engine/food';
import { fmtDate } from '../engine/dates';
import { hidesNumbers } from '../engine/targets';
import { allergenHits, allergenLabel, resolveKey } from '../engine/allergens';
import { dnaCautions } from '../engine/dna';
import { lookupBarcode } from '../lib/openFoodFacts';
import { getKey } from '../lib/aiSettings';
import type { FoodEntry } from '../types';

const LABELS = { kcal: 'Calories', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)', sugar: 'of which sugars', fibre: 'Fibre (g)', satFat: 'Saturated fat', salt: 'Salt (g)' };
type Figures = Record<(typeof MACROS)[number], string>;
type Row = { name: string; grams: string } & Figures & Pick<Draft, 'per100' | 'kcalLow' | 'kcalHigh' | 'ingredients' | 'allergens'>;
const figuresOf = (d: Draft) => Object.fromEntries(MACROS.map((k) => [k, str(d[k])])) as Figures;
const numbersOf = (r: Row) => Object.fromEntries(MACROS.map((k) => [k, num(r[k])]));
const toRow = (d: Draft): Row => ({ name: d.name, grams: str(d.grams), ...figuresOf(d), per100: d.per100, kcalLow: d.kcalLow, kcalHigh: d.kcalHigh, ingredients: d.ingredients, allergens: d.allergens });

const ROUGH = [['Small', 300, 15, 34, 12], ['Medium', 500, 25, 56, 19], ['Large', 800, 40, 90, 31]] as const;

function Flags({ text }: { text: string }) {
  const found = flagFoods(text, useApp().foods);
  if (!found.length) return null;
  return <p className="text-sm font-semibold text-warn">▲ In your food guide: {found.map((f) => `${f.name} (${f.red ? 'red' : 'amber'})`).join(', ')}</p>;
}

/** Nothing is saved until the figures have been looked over here. */
function Review({ date, entries, source, drafts, onSave, onClose }: { date: string; entries: FoodEntry[]; source: FoodEntry['source']; drafts: Draft[]; onSave: (e: FoodEntry[]) => void; onClose: () => void }) {
  const { state, foods, genetics } = useApp();
  const figures = !hidesNumbers(state.profile);
  const avoid = state.profile?.allergens ?? [];
  // Added on top of what was declared, never instead of it.
  const fromDna = dnaCautions(genetics, avoid.map(resolveKey)).map((c) => c.key);
  const watching = avoid.length + fromDna.length + foods.foods.filter((f) => f.uml >= foods.tiers.amberMin).length;
  const toCheck = (r: Row) => [...new Set([...allergenHits(avoid, r).map((h) => h.label), ...allergenHits(fromDna, r).map((h) => `${h.label} (DNA)`), ...flagFoods(`${r.name} ${r.ingredients ?? ''}`, foods).map((f) => f.name)])];
  const [rows, setRows] = useState(() => drafts.map(toRow));
  const update = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const setGrams = (i: number, grams: string) => {
    const { per100 } = rows[i];
    const g = num(grams);
    const figures = per100 && g != null ? scale(per100, g) : null;
    update(i, { grams, ...(figures && figuresOf({ ...figures, name: '' })) });
  };
  const ready = rows.length > 0 && rows.every((r) => r.name.trim());
  const save = () => onSave(rows.map((r) => JSON.parse(JSON.stringify({
    id: crypto.randomUUID(), name: r.name.trim(), source, grams: num(r.grams), ...numbersOf(r), check: toCheck(r).length ? toCheck(r) : undefined,
  }))));

  return (
    <Sheet title={source === 'photo' ? 'Check the estimate' : 'Check before saving'} onClose={onClose}
      actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={save}>Add to diary</Button></>}>
      {source === 'photo' && <Banner tone="warn" title="A rough estimate from a picture"><p>Portions, oil and sauces are easy to get wrong. Correct anything you know. Ingredients are a guess too, so check anything you must avoid.</p></Banner>}
      {!watching && rows.length > 0 && <Banner tone="info" title="Nothing to check this against yet"><p>Add allergies or intolerances in your account, or a food sensitivity report under Biology, and matching foods will be flagged here.</p></Banner>}
      {watching > 0 && rows.length > 0 && !rows.some((r) => toCheck(r).length) && <p className="text-xs text-muted">Checked against your {watching} watch item{watching === 1 ? '' : 's'}: nothing matched. That does not prove it is safe.</p>}
      {figures && rows.length > 0 && (
        <div className="rounded-xl border border-line p-3">
          <p className="mb-2 text-xs font-bold text-muted uppercase">What this does to your day</p>
          <Meter date={date} entries={entries} extra={rows.map((r) => ({ name: r.name, ...numbersOf(r) }))} />
          <div className="mt-3 empty:hidden"><Warnings date={date} extra={rows.map((r) => ({ name: r.name, ...numbersOf(r) }))} /></div>
        </div>
      )}
      {!rows.length && <p>No food was found. Try a clearer photo, or add it by hand.</p>}
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-xl bg-raised p-3">
          <Field label="Food"><input value={r.name} onChange={(e) => update(i, { name: e.target.value })} /></Field>
          {figures && source === 'manual' && (
            <div>
              <p className="mb-1 text-xs text-muted">Only the name is needed. Don't know the numbers? Pick a rough meal size.</p>
              <div className="flex gap-2">
                {ROUGH.map(([size, kcal, protein, carbs, fat]) => <Button key={size} className="flex-1 !px-2" onClick={() => update(i, { kcal: String(kcal), protein: String(protein), carbs: String(carbs), fat: String(fat), per100: undefined })}>{size}</Button>)}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="Amount (g or ml)" value={r.grams} onChange={(g) => setGrams(i, g)} />
            {figures && MACROS.slice(0, 4).map((k) => <NumberInput key={k} label={LABELS[k]} value={r[k]} onChange={(v) => update(i, { [k]: v, per100: undefined })} />)}
          </div>
          {figures && <details className="text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Sugar, fibre, saturated fat, salt</summary>
            <div className="grid grid-cols-2 gap-2">
              {MACROS.slice(4).map((k) => <NumberInput key={k} label={LABELS[k]} value={r[k]} onChange={(v) => update(i, { [k]: v, per100: undefined })} />)}
            </div>
          </details>}
          {allergenHits(avoid, r).map((h) => <Banner key={h.label} tone={h.declared ? 'critical' : 'warn'} title={`${h.declared ? 'Lists' : source === 'photo' ? 'May contain' : 'Mentions'} ${h.label.toLowerCase()}, which you asked us to watch`} />)}
          {source === 'manual' && avoid.length > 0 && <p className="text-xs text-muted">Only the words in the name are checked against your allergies, so some dishes will be missed. Check the label or ask.</p>}
          {allergenHits(fromDna, r).map((h) => <Banner key={`dna-${h.label}`} tone="warn" title={`Mentions ${allergenLabel(h.label.toLowerCase()).toLowerCase()}, flagged from your DNA report`} />)}
          {figures && r.kcalLow != null && r.kcalHigh != null && <p className="text-xs text-muted">First guess: somewhere from {Math.round(r.kcalLow)} to {Math.round(r.kcalHigh)} kcal.</p>}
          {source === 'barcode' && (r.ingredients
            ? <p className="text-xs text-muted">Ingredients: {r.ingredients}</p>
            : <p className="text-xs text-muted">No ingredient list, so nothing could be checked against your food guide.</p>)}
          {source === 'photo' && r.ingredients && <p className="text-xs text-muted">Likely ingredients (a guess): {r.ingredients}</p>}
          <Flags text={`${r.name} ${r.ingredients ?? ''}`} />
          {rows.length > 1 && <button type="button" className="min-h-11 text-sm link" onClick={() => setRows((all) => all.filter((_, n) => n !== i))}>Remove this item</button>}
        </div>
      ))}
    </Sheet>
  );
}

const Way = ({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-raised text-sm font-bold active:border-volt disabled:opacity-40">
    <Icon name={icon} className="h-8 w-8 text-volt" />
    {label}
  </button>
);

/** The three ways in. Used on the Log screen and by the Log button that follows you everywhere. */
export function FoodAdd({ date }: { date: string }) {
  const { daily } = useApp();
  const entries = daily.find((d) => d.date === date)?.foods ?? [];
  // The last few different foods, newest first, so a regular meal is two taps.
  const recent = [...new Map(daily.flatMap((d) => d.foods ?? []).map((e) => [e.name.toLowerCase(), e])).values()].slice(-6).reverse();
  const again = (e: FoodEntry) => {
    const figures = Object.fromEntries(MACROS.map((k) => [k, e[k]]));
    setMessage('');
    setReview({ source: e.source, drafts: [{ ...figures, name: e.name, grams: e.grams, per100: e.grams ? scale(figures, 10_000 / e.grams) : undefined }] });
  };
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState('');
  const [review, setReview] = useState<{ source: FoodEntry['source']; drafts: Draft[] } | null>(null);
  const [shooting, setShooting] = useState(false);
  const library = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const clear = () => { setMessage(''); setAdded(''); };
  const lookUp = async (code: string) => {
    const mine = ++request.current;
    setBusy(true);
    setMessage('');
    try {
      const draft = await lookupBarcode(code);
      if (mine !== request.current) return;
      if (!draft) setMessage(`Barcode ${code} is not in the database. Close this and add it by hand.`);
      else {
        setScanning(false);
        setReview({ source: 'barcode', drafts: [draft] });
      }
    } catch (e) {
      if (mine === request.current) setMessage((e as Error).message);
    } finally {
      if (mine === request.current) setBusy(false);
    }
  };

  const withKey = (then: () => void) => {
    clear();
    if (!getKey()) return setMessage('Photo estimates need your own API key. Add it in your account, under "AI features".');
    then();
  };
  const chosen = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void estimate(f); };
  const estimate = async (file: File) => {
    setBusy(true);
    setMessage('');
    try {
      const { estimatePhoto } = await import('../lib/photoEstimate');
      setReview({ source: 'photo', drafts: await estimatePhoto(file) });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = (next: FoodEntry[]) => saveDaily(date, { foods: next }).then(
    () => setAdded(`Added to ${fmtDate(date)}.`),
    (e: Error) => setMessage(`Not saved: ${e.message}`),
  );

  return (
    <Card title="Food Entry" info="foodDiary">
      <div className="grid grid-cols-3 gap-2">
        <Way icon="camera" label="Camera" onClick={() => withKey(() => setShooting(true))} disabled={busy} />
        <Way icon="barcode" label="Barcode" onClick={() => { clear(); setBusy(false); setScanning(true); }} />
        <Way icon="pen" label="By hand" onClick={() => { clear(); setReview({ source: 'manual', drafts: [{ name: '' }] }); }} />
      </div>
      <button type="button" className="mt-1 min-h-11 text-sm link disabled:opacity-40" disabled={busy} onClick={() => withKey(() => library.current!.click())}>Use a photo you already have</button>
      {recent.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold text-muted">Had it before? Tap to add again</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {recent.map((e) => <Button key={e.id} className="flex-none whitespace-nowrap" onClick={() => again(e)}>{e.name}</Button>)}
          </div>
        </div>
      )}
      <input ref={library} type="file" accept="image/*" hidden onChange={chosen} />
      {!scanning && <p role="status" className="mt-2 text-sm font-semibold text-warn empty:hidden">{busy ? 'Estimating from your photo…' : message}</p>}
      {added && <p role="status" className="mt-2 text-sm font-semibold text-volt">✓ {added}</p>}
      {shooting && <FoodCamera onClose={() => setShooting(false)} onLibrary={() => { setShooting(false); library.current!.click(); }} onPhoto={(f) => { setShooting(false); void estimate(f); }} />}
      {scanning && <Scanner busy={busy} message={message} onCode={lookUp} onClose={() => { request.current++; setScanning(false); setMessage(''); }} />}
      {review && <Review date={date} entries={entries} source={review.source} drafts={review.drafts} onClose={() => setReview(null)} onSave={(more) => { setReview(null); void save([...entries, ...more]); }} />}
    </Card>
  );
}

/** Folded away by default, so a long day of eating never pushes the controls out of reach. */
export function LoggedFood({ date }: { date: string }) {
  const { daily, today, state } = useApp();
  const figures = !hidesNumbers(state.profile);
  const entries = daily.find((d) => d.date === date)?.foods ?? [];
  const sum = totals(entries);
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<FoodEntry | null>(null);
  const [error, setError] = useState('');
  const id = useId();
  const remove = () => {
    const next = entries.filter((x) => x.id !== removing!.id);
    setRemoving(null);
    saveDaily(date, { foods: next.length ? next : undefined }).catch((e: Error) => setError(`Not removed: ${e.message}`));
  };
  return (
    <section className="card rounded-3xl border border-line bg-surface">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-16 w-full items-center justify-between gap-3 rounded-3xl p-5 text-left">
        <span>
          <span className="block text-sm font-bold text-food">{date === today ? "Today's logged food" : 'Logged food'}</span>
          <span className="block text-xs text-muted tabular-nums">{entries.length ? `${entries.length} item${entries.length === 1 ? '' : 's'}${figures ? ` · ${sum.kcal.toLocaleString('en-GB')} kcal` : ''}` : 'Nothing logged yet'}</span>
        </span>
        <Icon name="chevron" className={`h-5 w-5 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} className="border-t border-line px-5 pt-1 pb-4">
          {!entries.length && <p className="py-3 text-sm text-muted">Add something with Food Entry and it will be listed here.</p>}
          <ul className="divide-y divide-line">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{e.name}</span>
                  <span className="block text-xs text-muted">{[e.grams != null && `${e.grams}g`, figures && e.kcal != null && `${Math.round(e.kcal)} kcal`, figures && e.protein != null && `${Math.round(e.protein)}g protein`, e.source === 'photo' && 'estimated'].filter(Boolean).join(' · ')}</span>
                  {e.check?.length ? <span className="block text-xs font-semibold text-warn">▲ Check: {e.check.join(', ')}</span> : null}
                </span>
                <button type="button" aria-label={`Remove ${e.name}`} className="flex h-11 w-11 flex-none items-center justify-center text-muted" onClick={() => { setError(''); setRemoving(e); }}><Icon name="trash" className="h-5 w-5" /></button>
              </li>
            ))}
          </ul>
          {figures && entries.length > 0 && <p className="mt-2 border-t border-line pt-2 text-sm font-bold">{sum.kcal} kcal · protein {sum.protein}g · carbs {sum.carbs}g · fat {sum.fat}g</p>}
          {error && <p role="alert" className="mt-2 text-sm text-critical">■ {error}</p>}
        </div>
      )}
      {removing && (
        <Modal title="Are you sure you want to remove this?" actions={<><Button variant="primary" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={remove}>Remove</Button></>}>
          <p><strong>{removing.name}</strong>{figures && removing.kcal != null && ` (${Math.round(removing.kcal)} kcal)`} will be taken off your record for {fmtDate(date)}.</p>
          <p className="text-muted">You can always add it again later.</p>
        </Modal>
      )}
    </section>
  );
}

export default function FoodDiary({ date }: { date: string }) {
  const { daily } = useApp();
  const entries = daily.find((d) => d.date === date)?.foods ?? [];
  const goal = useGoal(date);
  return (
    <>
      <FoodAdd date={date} />
      <LoggedFood date={date} />
      <Warnings date={date} />
      {goal && <Card title="Energy and food" info="dailyGoal"><Meter date={date} entries={entries} /></Card>}
      <DayTotals key={date} date={date} />
    </>
  );
}
