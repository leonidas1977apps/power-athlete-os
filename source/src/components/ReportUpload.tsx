import { useRef, useState } from 'react';
import { useApp } from '../data';
import { db, saveConfig } from '../db';
import { addFoods, addGenes, watchList, type Found } from '../engine/docImport';
import { allergenLabel } from '../engine/allergens';
import { PROVIDERS, getKey, getProvider, setProvider, type Provider } from '../lib/aiSettings';
import { Service } from './PhotoSettings';
import { Button, Modal, Segmented, Toggle } from './ui';
import type { Profile } from '../types';

/** Reading a report during setup. What it names is offered as ticks, and nothing is used until agreed. */
export default function ReportUpload({ onUse, warnFigures }: { onUse: (keys: string[]) => void; warnFigures?: boolean }) {
  const { today, foods, genetics } = useApp();
  const picker = useRef<HTMLInputElement>(null);
  const [which, setWhich] = useState(getProvider);
  const [, refresh] = useState(0);
  const [asking, setAsking] = useState<'key' | 'consent'>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [found, setFound] = useState<Found[]>();
  const [off, setOff] = useState<string[]>([]);
  const [keepRest, setKeepRest] = useState(true);

  const all = { markers: found?.flatMap((f) => f.markers) ?? [], foods: found?.flatMap((f) => f.foods) ?? [], genes: found?.flatMap((f) => f.genes) ?? [] };
  const named = found ? watchList({ allergens: [] } as unknown as Profile, all.foods) : [];
  const measured = all.foods.filter((f) => f.value != null).length;
  const count = (n: number, one: string) => n > 0 && `${n} ${one}${n === 1 ? '' : 's'}`;
  const rest = found ? [count(all.markers.length, 'test result'), count(measured, 'food score'), count(all.genes.length, 'genetic note')].filter(Boolean).join(', ') : '';

  const start = () => { setMessage(''); setAsking(getKey() ? 'consent' : 'key'); };
  const read = async (files: File[]) => {
    setBusy(true);
    const done: Found[] = [];
    const failed: string[] = [];
    try {
      const { readDocument } = await import('../lib/readDocument');
      for (const file of files) {
        try {
          done.push(await readDocument(file));
        } catch (e) {
          failed.push(files.length > 1 ? `${file.name}: ${(e as Error).message}` : (e as Error).message);
        }
      }
    } catch (e) {
      failed.push((e as Error).message);
    } finally {
      setBusy(false);
      if (done.length) { setFound(done); setOff([]); }
      setMessage(failed.join(' '));
    }
  };
  const use = async () => {
    const keys = named.filter((k) => !off.includes(k));
    try {
      if (keepRest && rest) {
        let guide = foods;
        let notes = genetics;
        for (const f of found!) {
          const date = f.date ?? today;
          if (f.markers.length) await db.labs.add({ id: crypto.randomUUID(), lab: f.lab || 'Imported results', date, markers: f.markers });
          guide = addFoods(guide, f.foods, date);
          notes = addGenes(notes, f.genes, date);
        }
        await saveConfig('foods', guide);
        await saveConfig('genetics', notes);
      }
      onUse(keys);
      setFound(undefined);
      setMessage(`${keys.length ? 'Added to your allergies.' : 'Saved.'} Add anything else below.`);
    } catch (e) {
      setMessage(`Not saved: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-raised p-3 text-sm">
      <div>
        <p className="font-bold">Have an allergy report or blood results?</p>
        <p className="text-muted">Upload a PDF or photo and we will pick out what to watch for. To choose several, press and hold the first. Optional.</p>
        {warnFigures && <p className="text-muted">Reports can include weight and other body figures. Upload only if you are happy to see them.</p>}
      </div>
      {!found && <Button variant="primary" className="w-full" disabled={busy} onClick={start}>{busy ? 'Reading your report…' : 'Upload a report'}</Button>}
      <input ref={picker} type="file" multiple accept=".pdf,.csv,.txt,.tsv,application/pdf,image/*" hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void read(f); }} />
      {asking === 'key' && !found && (
        <div className="space-y-2 border-t border-line pt-3">
          <p>Reading a report needs your own AI key. Add one here, or carry on and upload it later under Biology.</p>
          <Segmented label="AI service" options={(Object.keys(PROVIDERS) as Provider[]).map((p) => ({ value: p, label: p === 'anthropic' ? 'Claude' : p === 'gemini' ? 'Gemini' : 'OpenAI' }))} value={which} onChange={(p: Provider) => { setProvider(p); setWhich(p); }} />
          <Service key={which} which={which} onChange={() => { refresh((n) => n + 1); if (getKey(which)) setAsking('consent'); }} />
        </div>
      )}
      {found && (
        <div className="space-y-2">
          {named.length ? (
            <fieldset>
              <legend className="font-bold text-volt">Found in your report. Use these?</legend>
              {named.map((k) => (
                <label key={k} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" checked={!off.includes(k)} onChange={() => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))} />
                  <span className="font-semibold">{allergenLabel(k)}</span>
                </label>
              ))}
            </fieldset>
          ) : <p className="font-semibold">No allergies or intolerances are named in it.</p>}
          {rest && <Toggle label="Keep the rest under Biology" hint={rest} checked={keepRest} onChange={setKeepRest} />}
          <p className="text-xs text-muted">Check against the original: reading can go wrong. A report that misses something does not prove it is safe.</p>
          <div className="flex gap-2"><Button onClick={() => setFound(undefined)}>Discard</Button><Button variant="primary" className="flex-1" disabled={!named.length && !(keepRest && rest)} onClick={() => void use()}>{named.length ? 'Use these' : 'Save'}</Button></div>
        </div>
      )}
      {message && <p role="status" className="font-semibold text-volt">{message}</p>}
      {asking === 'consent' && (
        <Modal title="This sends your document off the device" actions={<><Button onClick={() => setAsking(undefined)}>Not now</Button><Button variant="primary" onClick={() => { setAsking(undefined); picker.current!.click(); }}>I agree, choose file</Button></>}>
          <p>The whole file goes to {PROVIDERS[getProvider()].company}, using your API key, to be read. Health information is sensitive, and you cannot take it back once sent.</p>
          <p className="text-muted">Cover your name and date of birth first if you can. Only what you agree to afterwards is saved, here on this device. The file itself is not kept.</p>
        </Modal>
      )}
    </div>
  );
}
