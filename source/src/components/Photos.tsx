import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../data';
import { hidesNumbers } from '../engine/targets';
import { db } from '../db';
import { fmtDate } from '../engine/dates';
import { getKey, provider } from '../lib/aiSettings';
import { base64, toJpeg } from '../lib/image';
import { Sheet } from './Info';
import Icon from './Icons';
import PhotoCamera from './PhotoCamera';
import { Button, Card, Field, Modal } from './ui';
import type { Photo } from '../types';

function Picture({ photo, label, className = '' }: { photo: Photo; label: string; className?: string }) {
  const url = useMemo(() => URL.createObjectURL(photo.image), [photo.image]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img src={url} alt={label} className={`w-full rounded-xl bg-raised object-cover ${className}`} />;
}

const PROMPT = (from: string, to: string, goal: string) => `These are two progress photos of the same adult, from their own private fitness diary. The first was taken on ${from} and the second on ${to}. Their goal is: ${goal}. Compare them and reply in British English, in plain text, under 150 words.
Say first what looks different for the better, being specific and honest: posture, definition, shape, how they carry themselves. If you cannot see a difference, say so kindly. Note anything about lighting, pose or distance that could explain what you see. End with one practical, encouraging next step linked to their goal.
Do not estimate body fat, weight or health, do not judge attractiveness, and do not suggest eating less than usual. If the photos are not of a person, or the person may be under 18, say you cannot comment.`;

/** Feedback is opt-in every time, and never offered where comments on a body could do harm. */
function Feedback({ before, after, start }: { before: Photo; after: Photo; start?: boolean }) {
  const { state } = useApp();
  const p = state.profile;
  // Coming from "Ask AI to compare", the question of sending is put straight away. Nothing leaves without a yes.
  const [ask, setAsk] = useState(!!start);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (p && (p.age < 18 || p.health.includes('eating'))) return <p className="text-xs text-muted">AI comments on photos are switched off, based on your answers during setup.</p>;
  if (!getKey()) return <p className="text-xs text-muted">For optional AI feedback, add your own API key in your account, under "AI features".</p>;
  const run = async () => {
    setAsk(false);
    setBusy(true);
    setText('');
    try {
      const { askAI } = await import('../lib/ai');
      const image = async (x: Photo) => ({ type: 'image' as const, data: await base64(x.image) });
      setText(await askAI([await image(before), await image(after), { type: 'text', text: PROMPT(before.date, after.date, p?.goal ?? 'general fitness') }]));
    } catch (e) {
      setText((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <Button variant="primary" className="w-full" disabled={busy} onClick={() => setAsk(true)}>{busy ? 'Looking…' : 'Ask for AI summary'}</Button>
      {text && <p role="status" className="rounded-xl bg-raised p-3 text-sm whitespace-pre-line">{text}</p>}
      {ask && (
        <Modal title="Send these two photos?" actions={<><Button onClick={() => setAsk(false)}>Not now</Button><Button variant="primary" onClick={run}>Send</Button></>}>
          <p>The two photos you picked will leave this device and go to {provider().company}, using your API key, to be commented on. Your name is not sent.</p>
          <p className="text-muted">The summary is not saved.</p>
        </Modal>
      )}
    </div>
  );
}

function Compare({ photos, ai, onClose }: { photos: Photo[]; ai?: boolean; onClose: () => void }) {
  // The latest photo against the first one taken the same way, where there is one.
  const latest = photos[photos.length - 1];
  const [a, setA] = useState((photos.find((p) => p.pose === latest.pose && p.id !== latest.id) ?? photos[0]).id);
  const [b, setB] = useState(latest.id);
  const before = photos.find((p) => p.id === a) ?? photos[0];
  const after = photos.find((p) => p.id === b) ?? photos[photos.length - 1];
  const options = photos.map((p, i) => <option key={p.id} value={p.id}>{fmtDate(p.date, { day: 'numeric', month: 'short', year: 'numeric' })}{i === 0 ? ' (baseline)' : ''}</option>);
  return (
    <Sheet title="Compare photos" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {([['Before', before, a, setA], ['After', after, b, setB]] as const).map(([label, photo, value, set]) => (
          <div key={label} className="space-y-2">
            <Field label={label}><select value={value} onChange={(e) => set(e.target.value)}>{options}</select></Field>
            <Picture photo={photo} label={`${label}: ${fmtDate(photo.date)}`} className="aspect-[3/4]" />
          </div>
        ))}
      </div>
      {before.id === after.id ? <p className="text-muted">Pick two different photos to compare.</p> : <Feedback key={`${a}${b}`} before={before} after={after} start={ai} />}
    </Sheet>
  );
}

export default function Photos({ date }: { date: string }) {
  const { state } = useApp();
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), []) ?? [];
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [shooting, setShooting] = useState(false);
  const [comparing, setComparing] = useState<'look' | 'ai' | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [removing, setRemoving] = useState<Photo | null>(null);
  const [error, setError] = useState('');
  const add = async (file: Blob, pose?: Photo['pose']) => {
    setError('');
    try {
      await db.photos.add({ id: crypto.randomUUID(), date, image: await toJpeg(file), ...(pose && { pose }) });
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}`);
    }
  };
  // Comparing body shape can do harm after an eating disorder history. Photos already taken are kept.
  if (hidesNumbers(state.profile)) return null;
  return (
    <Card title="Progress photos" info="photos">
      <div className="grid grid-cols-2 gap-2">
        <Button className="flex items-center justify-center gap-2 whitespace-nowrap" onClick={() => setShooting(true)}><Icon name="camera" className="h-5 w-5" />Camera</Button>
        <Button className="flex items-center justify-center gap-2 whitespace-nowrap" onClick={() => picker.current!.click()}><Icon name="upload" className="h-5 w-5" />Upload</Button>
      </div>
      {[camera, picker].map((ref) => (
        <input key={ref === camera ? 'camera' : 'library'} ref={ref} type="file" accept="image/*" capture={ref === camera ? 'environment' : undefined} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void add(f); }} />
      ))}
      {shooting && <PhotoCamera photos={photos} onClose={() => setShooting(false)} onUsePhone={() => { setShooting(false); camera.current!.click(); }} onPhoto={(image, pose) => { setShooting(false); void add(image, pose); }} />}
      {error && <p role="alert" className="mt-2 text-sm text-critical">■ {error}</p>}
      {!photos.length ? <p className="mt-3 text-sm text-muted">Your first photo becomes your baseline. Take it in good light, and use the same spot each time.</p> : (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, i) => (
            <li key={p.id} className="w-24 flex-none">
              <button type="button" className="block w-full" onClick={() => setViewing(p)}><Picture photo={p} label={`Photo from ${fmtDate(p.date)}`} className="aspect-[3/4]" /></button>
              <p className="mt-1 text-center text-xs text-muted">{i === 0 ? 'Baseline' : fmtDate(p.date, { day: 'numeric', month: 'short' })}</p>
            </li>
          ))}
        </ul>
      )}
      {photos.length > 1 && (
        <div className="mt-2 grid gap-2">
          <Button variant="primary" className="w-full" onClick={() => setComparing('ai')}>Ask AI to compare</Button>
          <Button className="w-full" onClick={() => setComparing('look')}>Compare two photos</Button>
        </div>
      )}
      {photos.length === 1 && <p className="mt-2 text-xs text-muted">Add a second photo to compare them, yourself or with AI.</p>}
      {comparing && photos.length > 1 && <Compare photos={photos} ai={comparing === 'ai'} onClose={() => setComparing(null)} />}
      {viewing && (
        <Sheet title={fmtDate(viewing.date, { day: 'numeric', month: 'long', year: 'numeric' })} onClose={() => setViewing(null)} actions={<Button onClick={() => setRemoving(viewing)}>Delete this photo</Button>}>
          <Picture photo={viewing} label={`Photo from ${fmtDate(viewing.date)}`} />
        </Sheet>
      )}
      {removing && (
        <Modal title="Delete this photo?" actions={<><Button variant="primary" onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={() => { void db.photos.delete(removing.id); setRemoving(null); setViewing(null); }}>Delete</Button></>}>
          <p>It cannot be brought back: photos are not part of the backup file.</p>
        </Modal>
      )}
    </Card>
  );
}
