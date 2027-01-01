import { useRef, useState } from 'react';
import { hidesNumbers } from '../engine/targets';
import { useApp } from '../data';
import { db, patchState, saveConfig } from '../db';
import { addFoods, addGenes, areaOf, watchList, type Found } from '../engine/docImport';
import { fmtDate } from '../engine/dates';
import { allergenLabel } from '../engine/allergens';
import { getKey, provider } from '../lib/aiSettings';
import { Sheet } from './Info';
import { Button, Card, Field, Modal, Toggle } from './ui';

type Item = { id: string; label: string };
const items = (f: Found): [string, Item[]][] => [
  ['Test results', f.markers.map((m, i) => ({ id: `m${i}`, label: `${m.name}: ${m.value} ${m.unit}` }))],
  ['Foods', f.foods.map((x, i) => ({ id: `f${i}`, label: `${x.name}: ${x.level}${x.value == null ? '' : ` (${x.value})`}` })).filter((_, i) => f.foods[i].level !== 'fine' || f.foods[i].value != null)],
  ['Genetic notes', f.genes.map((g, i) => ({ id: `g${i}`, label: `${areaOf(g)}: ${g.title}, ${g.result}` }))],
];

/** Nothing is filed until it has been looked over and ticked here. */
function Review({ found, part, onClose, onSaved }: { found: Found; part: string; onClose: () => void; onSaved: (message: string) => void }) {
  const { today, foods, genetics, state } = useApp();
  const groups = items(found).filter(([, list]) => list.length);
  const [off, setOff] = useState<string[]>([]);
  const [date, setDate] = useState(found.date ?? today);
  const [lab, setLab] = useState(found.lab || 'Imported results');
  const keep = <T,>(prefix: string, list: T[]) => list.filter((_, i) => !off.includes(`${prefix}${i}`));
  // When the document overlaps with what is already here, the person chooses whether it adds to it or takes over.
  const [step, setStep] = useState<'review' | 'choose' | 'override' | 'sure'>('review');
  const [dropped, setDropped] = useState<string[]>([]);
  const [newFoods, setNewFoods] = useState(false);
  const mine = state.profile?.allergens ?? [];
  const theirs = state.profile ? watchList({ ...state.profile, allergens: [] }, keep('f', found.foods)) : [];
  const all = [...new Set([...mine, ...theirs])];
  const hasFoods = foods.foods.length > 0 && keep('f', found.foods).some((f) => f.value != null);
  const stopping = mine.filter((k) => dropped.includes(k));
  const next = () => (mine.length || hasFoods ? setStep('choose') : void save(false));
  const save = async (override: boolean) => {
    try {
      const markers = keep('m', found.markers);
      const eaten = keep('f', found.foods);
      const genes = keep('g', found.genes);
      if (markers.length) await db.labs.add({ id: crypto.randomUUID(), lab: lab.trim() || 'Imported results', date, markers });
      await saveConfig('foods', addFoods(override && newFoods && hasFoods ? { ...foods, foods: [] } : foods, eaten, date));
      await saveConfig('genetics', addGenes(genetics, genes, date));
      if (state.profile) await patchState({ profile: { ...state.profile, allergens: override ? all.filter((k) => !dropped.includes(k)) : watchList(state.profile, eaten) } });
      onSaved(genes.length ? 'Saved. Under DNA you can see what these notes change in your plan.' : 'Saved. You will find it under Labs or Foods.');
    } catch (e) {
      onSaved(`Not saved: ${(e as Error).message}`);
    }
  };
  if (step === 'choose') {
    return (
      <Sheet title="Override what you told us?" onClose={onClose} actions={<><Button onClick={() => setStep('override')}>Override</Button><Button variant="primary" onClick={() => save(false)}>Keep both</Button></>}>
        <p>A report can be more reliable than memory. You can add it alongside your current answers, or let it take over and choose what stays.</p>
        <p className="text-muted">Blood results and DNA notes are always added to what is here, never swapped out.</p>
      </Sheet>
    );
  }
  if (step === 'override' || step === 'sure') {
    return (
      <Sheet title="What should we keep watching?" onClose={onClose} actions={<><Button onClick={() => setStep('choose')}>Back</Button><Button variant="primary" onClick={() => (stopping.length ? setStep('sure') : void save(true))}>Save</Button></>}>
        {all.length > 0 && (
          <fieldset>
            <legend className="font-bold text-volt">Allergies and intolerances</legend>
            {all.map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={!dropped.includes(k)} onChange={() => setDropped((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]))} />
                <span><span className="font-semibold">{allergenLabel(k)}</span> <span className="text-xs text-muted">{mine.includes(k) ? (theirs.includes(k) ? 'yours and the report' : 'you added this') : 'from the report'}</span></span>
              </label>
            ))}
          </fieldset>
        )}
        {hasFoods && <Toggle label="Replace my food guide with this report's" hint="Your current red, amber and green list is removed." checked={newFoods} onChange={setNewFoods} />}
        <p className="text-muted">We will keep an eye on everything you leave ticked when you add food. A report that misses something does not prove it is safe.</p>
        {step === 'sure' && (
          <Modal title="Are you sure?" actions={<><Button variant="primary" onClick={() => setStep('override')}>Go back</Button><Button variant="danger" onClick={() => save(true)}>Yes, stop watching</Button></>}>
            <p>You will no longer be warned about <strong>{stopping.map(allergenLabel).join(', ').toLowerCase()}</strong>. If it is an allergy, check with your doctor before eating it.</p>
          </Modal>
        )}
      </Sheet>
    );
  }
  return (
    <Sheet title={`Check what was read${part}`} onClose={onClose} actions={<><Button onClick={onClose}>Discard</Button><Button variant="primary" disabled={!groups.length} onClick={next}>Save ticked</Button></>}>
      {!groups.length ? <p>Nothing usable was found in that document.</p> : <p className="text-muted">Compare these with the original. Reading documents can go wrong, so untick anything that is not right.</p>}
      {found.markers.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Lab"><input value={lab} onChange={(e) => setLab(e.target.value)} /></Field>
          <Field label={found.date ? 'Sample date' : 'Sample date (not printed)'}><input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        </div>
      )}
      {groups.map(([title, list]) => (
        <fieldset key={title}>
          <legend className="font-bold text-volt">{title}</legend>
          {list.map((x) => (
            <label key={x.id} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={!off.includes(x.id)} onChange={() => setOff((o) => (o.includes(x.id) ? o.filter((y) => y !== x.id) : [...o, x.id]))} />
              <span>{x.label}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {found.foods.some((f) => f.level !== 'fine') && !state.profile && <p className="text-warn">Finish setup first if you want these added to your watch list.</p>}
      <p className="text-muted">Dated {fmtDate(date)}. These notes are for your reference and are not medical advice.</p>
    </Sheet>
  );
}

export default function DocImport() {
  const { state } = useApp();
  const picker = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [unread, setUnread] = useState('');
  // Files are read together, then looked over one at a time.
  const [queue, setQueue] = useState<Found[]>([]);
  const [total, setTotal] = useState(0);
  const start = () => {
    setMessage('');
    setUnread('');
    if (!getKey()) return setMessage('Reading documents needs your own API key. Add it in your account, under "AI features".');
    setConsent(true);
  };
  const read = async (files: File[]) => {
    const done: Found[] = [];
    const failed: string[] = [];
    try {
      const { readDocument } = await import('../lib/readDocument');
      for (const [i, file] of files.entries()) {
        setBusy(files.length > 1 ? `Reading document ${i + 1} of ${files.length}…` : 'Reading your document…');
        try {
          done.push(await readDocument(file));
        } catch (e) {
          failed.push(files.length > 1 ? `${file.name}: ${(e as Error).message}` : (e as Error).message);
        }
      }
    } catch (e) {
      failed.push((e as Error).message);
    } finally {
      setBusy('');
      setTotal(done.length);
      setQueue(done);
      setUnread(failed.join(' '));
    }
  };
  const next = () => setQueue((q) => q.slice(1));
  return (
    <Card title="Add from a document" info="documents">
      <p className="mb-3 text-sm text-muted">Blood results, allergy or sensitivity reports, DNA reports: a PDF, photo, screenshot or CSV. You can choose several at once (press and hold the first, then tap the others), and each adds to what is already here.</p>
      {hidesNumbers(state.profile) && <p className="mb-3 text-sm text-muted">Reports can include weight and other body figures. Upload only if you are happy to see them.</p>}
      <Button variant="primary" className="w-full" disabled={!!busy} onClick={start}>{busy || 'Choose documents'}</Button>
      <input ref={picker} type="file" multiple accept=".pdf,.csv,.txt,.tsv,application/pdf,image/*" hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void read(f); }} />
      {(message || unread) && <p role="status" className="mt-2 text-sm font-semibold text-warn">{[message, unread].filter(Boolean).join(' ')}</p>}
      {consent && (
        <Modal title="This sends your documents off the device" actions={<><Button onClick={() => setConsent(false)}>Not now</Button><Button variant="primary" onClick={() => { setConsent(false); picker.current!.click(); }}>I agree, choose files</Button></>}>
          <p>Each whole file goes to {provider().company}, using your API key, to be read. Health and DNA information is sensitive, and you cannot take it back once sent.</p>
          <p className="text-muted">Cover your name and date of birth first if you can. Only what you tick afterwards is saved, here on this device. The files themselves are not kept.</p>
        </Modal>
      )}
      {queue.length > 0 && <Review key={total - queue.length} found={queue[0]} part={total > 1 ? ` (${total - queue.length + 1} of ${total})` : ''} onClose={next} onSaved={(m) => { next(); setMessage(m); }} />}
    </Card>
  );
}
