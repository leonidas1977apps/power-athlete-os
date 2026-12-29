import { useRef, useState } from 'react';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { Sheet } from './Info';
import Scanner from './Scanner';
import { Meter } from './GoalMeter';
import { Banner, Button, Card, NumberInput, Field, num, str } from './ui';
import { MACROS, flagFoods, scale, totals, type Draft } from '../engine/food';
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
  const avoid = useApp().state.profile?.allergens ?? [];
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
    id: crypto.randomUUID(), name: r.name.trim(), source, grams: num(r.grams), ...numbersOf(r),
  }))));

  return (
    <Sheet title={source === 'photo' ? 'Check the estimate' : 'Check before saving'} onClose={onClose}
      actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={save}>Add to diary</Button></>}>
      {source === 'photo' && <Banner tone="warn" title="A rough estimate from a picture"><p>Portions, oil and sauces are easy to get wrong. Correct anything you know. It cannot see ingredients.</p></Banner>}
      {rows.length > 0 && (
        <div className="rounded-xl border border-line p-3">
          <p className="mb-2 text-xs font-bold text-muted uppercase">What this does to your day</p>
          <Meter date={date} entries={entries} extra={rows.map((r) => ({ name: r.name, ...numbersOf(r) }))} />
        </div>
      )}
      {!rows.length && <p>No food was found. Try a clearer photo, or add it by hand.</p>}
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-xl bg-raised p-3">
          <Field label="Food"><input value={r.name} onChange={(e) => update(i, { name: e.target.value })} /></Field>
          {source === 'manual' && (
            <div>
              <p className="mb-1 text-xs text-muted">Only the name is needed. Don't know the numbers? Pick a rough meal size.</p>
              <div className="flex gap-2">
                {ROUGH.map(([size, kcal, protein, carbs, fat]) => <Button key={size} className="flex-1 !px-2" onClick={() => update(i, { kcal: String(kcal), protein: String(protein), carbs: String(carbs), fat: String(fat), per100: undefined })}>{size}</Button>)}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="Amount (g or ml)" value={r.grams} onChange={(g) => setGrams(i, g)} />
            {MACROS.slice(0, 4).map((k) => <NumberInput key={k} label={LABELS[k]} value={r[k]} onChange={(v) => update(i, { [k]: v, per100: undefined })} />)}
          </div>
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Sugar, fibre, saturated fat, salt</summary>
            <div className="grid grid-cols-2 gap-2">
              {MACROS.slice(4).map((k) => <NumberInput key={k} label={LABELS[k]} value={r[k]} onChange={(v) => update(i, { [k]: v, per100: undefined })} />)}
            </div>
          </details>
          {r.allergens?.filter((a) => avoid.includes(a)).map((a) => <Banner key={a} tone="critical" title={`Lists ${a.replace('-', ' ')}, which you asked us to watch`} />)}
          {r.kcalLow != null && r.kcalHigh != null && <p className="text-xs text-muted">First guess: somewhere from {Math.round(r.kcalLow)} to {Math.round(r.kcalHigh)} kcal.</p>}
          {source === 'barcode' && (r.ingredients
            ? <p className="text-xs text-muted">Ingredients: {r.ingredients}</p>
            : <p className="text-xs text-muted">No ingredient list, so nothing could be checked against your food guide.</p>)}
          <Flags text={`${r.name} ${r.ingredients ?? ''}`} />
          {rows.length > 1 && <button type="button" className="min-h-11 text-sm underline" onClick={() => setRows((all) => all.filter((_, n) => n !== i))}>Remove this item</button>}
        </div>
      ))}
    </Sheet>
  );
}

export default function FoodDiary({ date }: { date: string }) {
  const { daily } = useApp();
  const entries = daily.find((d) => d.date === date)?.foods ?? [];
  const sum = totals(entries);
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
  const [review, setReview] = useState<{ source: FoodEntry['source']; drafts: Draft[] } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef(0);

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

  const photo = () => {
    if (!getKey()) return setMessage('Photo estimates need your own API key. Add it under Plan, in "Photo estimates".');
    setMessage('');
    picker.current!.click();
  };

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

  const save = (next: FoodEntry[]) => saveDaily(date, { foods: next.length ? next : undefined }).catch((e: Error) => setMessage(`Not saved: ${e.message}`));

  return (
    <Card title="Food diary" info="foodDiary">
      <div className="grid grid-cols-3 gap-2">
        <Button variant="primary" onClick={() => { setMessage(''); setBusy(false); setScanning(true); }}>Barcode</Button>
        <Button onClick={photo} disabled={busy}>Photo</Button>
        <Button onClick={() => { setMessage(''); setReview({ source: 'manual', drafts: [{ name: '' }] }); }}>By hand</Button>
      </div>
      {recent.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold text-muted">Had it before? Tap to add again</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {recent.map((e) => <Button key={e.id} className="flex-none whitespace-nowrap" onClick={() => again(e)}>{e.name}</Button>)}
          </div>
        </div>
      )}
      <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void estimate(f); }} />
      {!scanning && <p role="status" className="mt-2 text-sm font-semibold text-warn empty:hidden">{busy ? 'Estimating from your photo…' : message}</p>}
      {!scanning && !review && <div className="mt-3 empty:hidden"><Meter date={date} entries={entries} /></div>}
      {entries.length === 0 ? <p className="mt-3 text-sm text-muted">Nothing logged yet.</p> : (
        <>
          <ul className="mt-3 divide-y divide-line">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{e.name}</span>
                  <span className="block text-xs text-muted">{[e.grams != null && `${e.grams} g`, e.kcal != null && `${Math.round(e.kcal)} kcal`, e.protein != null && `${Math.round(e.protein)} g protein`, e.source === 'photo' && 'estimated'].filter(Boolean).join(' · ')}</span>
                </span>
                <button type="button" aria-label={`Remove ${e.name}`} className="h-11 w-11 flex-none text-muted" onClick={() => save(entries.filter((x) => x.id !== e.id))}>✕</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-sm font-bold">{sum.kcal} kcal · protein {sum.protein} g · carbs {sum.carbs} g · fat {sum.fat} g</p>
        </>
      )}
      {scanning && <Scanner busy={busy} message={message} onCode={lookUp} onClose={() => { request.current++; setScanning(false); setMessage(''); }} />}
      {review && <Review date={date} entries={entries} source={review.source} drafts={review.drafts} onClose={() => setReview(null)} onSave={(added) => { setReview(null); void save([...entries, ...added]); }} />}
    </Card>
  );
}
