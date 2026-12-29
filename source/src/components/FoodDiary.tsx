import { useRef, useState } from 'react';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { Sheet } from './Info';
import Scanner from './Scanner';
import { Banner, Button, Card, NumberInput, Field, num, str } from './ui';
import { MACROS, flagFoods, scale, totals, type Draft } from '../engine/food';
import { lookupBarcode } from '../lib/openFoodFacts';
import { getKey } from '../lib/aiSettings';
import type { FoodEntry } from '../types';

const LABELS = { kcal: 'Calories', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)' };
type Row = Record<'name' | 'grams' | (typeof MACROS)[number], string> & Pick<Draft, 'per100' | 'kcalLow' | 'kcalHigh' | 'ingredients'>;
const toRow = (d: Draft): Row => ({ name: d.name, grams: str(d.grams), kcal: str(d.kcal), protein: str(d.protein), carbs: str(d.carbs), fat: str(d.fat), per100: d.per100, kcalLow: d.kcalLow, kcalHigh: d.kcalHigh, ingredients: d.ingredients });

function Flags({ text }: { text: string }) {
  const found = flagFoods(text, useApp().foods);
  if (!found.length) return null;
  return <p className="text-sm font-semibold text-warn">▲ In your food guide: {found.map((f) => `${f.name} (${f.red ? 'red' : 'amber'})`).join(', ')}</p>;
}

/** Nothing is saved until the figures have been looked over here. */
function Review({ source, drafts, onSave, onClose }: { source: FoodEntry['source']; drafts: Draft[]; onSave: (e: FoodEntry[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState(() => drafts.map(toRow));
  const update = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const setGrams = (i: number, grams: string) => {
    const { per100 } = rows[i];
    const g = num(grams);
    const figures = per100 && g != null ? scale(per100, g) : null;
    update(i, { grams, ...(figures && { kcal: str(figures.kcal), protein: str(figures.protein), carbs: str(figures.carbs), fat: str(figures.fat) }) });
  };
  const ready = rows.length > 0 && rows.every((r) => r.name.trim());
  const save = () => onSave(rows.map((r) => JSON.parse(JSON.stringify({
    id: crypto.randomUUID(), name: r.name.trim(), source, grams: num(r.grams), kcal: num(r.kcal), protein: num(r.protein), carbs: num(r.carbs), fat: num(r.fat),
  }))));

  return (
    <Sheet title={source === 'photo' ? 'Check the estimate' : 'Check before saving'} onClose={onClose}
      actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={save}>Add to diary</Button></>}>
      {source === 'photo' && <Banner tone="warn" title="A rough estimate from a picture"><p>Portions, oil and sauces are easy to get wrong. Correct anything you know. It cannot see ingredients.</p></Banner>}
      {!rows.length && <p>No food was found. Try a clearer photo, or add it by hand.</p>}
      {rows.map((r, i) => (
        <div key={i} className="space-y-2 rounded-xl bg-raised p-3">
          <Field label="Food"><input value={r.name} onChange={(e) => update(i, { name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <NumberInput label="Amount (g or ml)" value={r.grams} onChange={(g) => setGrams(i, g)} />
            {MACROS.map((k) => <NumberInput key={k} label={LABELS[k]} value={r[k]} onChange={(v) => update(i, { [k]: v, per100: undefined })} />)}
          </div>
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
      <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void estimate(f); }} />
      {!scanning && <p role="status" className="mt-2 text-sm font-semibold text-warn empty:hidden">{busy ? 'Estimating from your photo…' : message}</p>}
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
      {review && <Review source={review.source} drafts={review.drafts} onClose={() => setReview(null)} onSave={(added) => { setReview(null); void save([...entries, ...added]); }} />}
    </Card>
  );
}
