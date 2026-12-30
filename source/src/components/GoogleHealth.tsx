import { useEffect, useState } from 'react';
import { useApp } from '../data';
import type { Imported } from '../engine/watch';
import { dayPatches } from '../engine/googleHealth';
import { prefs } from '../lib/prefs';
import { saveDaily } from '../db';
import { clientId, loadSignIn, saveClientId, syncHealth } from '../lib/googleHealth';
import { Sheet } from './Info';
import { Button, Field } from './ui';

export default function GoogleHealth({ onClose, onFound }: { onClose: () => void; onFound: (found: Imported[], sleep: string) => void }) {
  const { today, daily } = useApp();
  const [saved, setSaved] = useState(clientId);
  const [typed, setTyped] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Loaded ahead of the tap, so that Google's window opens without being blocked.
  useEffect(() => { loadSignIn().then(() => setReady(true), (e: Error) => setError(e.message)); }, []);

  const save = () => {
    const wrong = saveClientId(typed);
    setError(wrong ?? '');
    if (!wrong) setSaved(clientId());
  };
  const sync = () => {
    setBusy(true);
    setError('');
    syncHealth(today).then(async ({ workouts, problems, ...found }) => {
      // These have nothing to choose between, so they are saved straight away.
      const due = dayPatches(found, daily);
      for (const { date, patch } of due.days) await saveDaily(date, patch);
      prefs.setSynced();
      const got = [found.activity.length && 'steps and energy', found.hrv.length && 'HRV', found.nights.length && 'sleep'].filter(Boolean);
      const summary = !got.length ? 'Google Health had no steps, energy, HRV or sleep to add.'
        : due.days.length ? `Updated ${due.days.length} day${due.days.length === 1 ? '' : 's'} of ${got.join(', ')}.`
          : 'Already up to date. Anything you typed in was left as it was.';
      onFound(workouts, [summary, ...problems].join(' '));
    }).catch((e: Error) => { setError(e.message); setBusy(false); });
  };

  return (
    <Sheet title="Google Health" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button>{saved
      ? <Button variant="primary" disabled={!ready || busy} onClick={sync}>{busy ? 'Syncing…' : 'Sign in and sync'}</Button>
      : <Button variant="primary" disabled={!typed.trim()} onClick={save}>Save ID</Button>}</>}>
      <p>Brings in workouts, sleep, steps, energy burned and HRV from the last 90 days. APEX only reads them, and contacts Google only when you sync.</p>
      {saved ? (
        <button type="button" className="min-h-11 text-sm font-semibold text-muted" onClick={() => { setTyped(saved); setSaved(''); }}>Change client ID</button>
      ) : (
        <>
          <Field label="Google client ID"><input autoCapitalize="none" autoCorrect="off" spellCheck={false} value={typed} onChange={(e) => { setTyped(e.target.value); setError(''); }} /></Field>
          <p className="text-xs text-muted">From Google Cloud, under Google Auth Platform, then Clients. Never paste the client secret.</p>
        </>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-warn">▲ {error}</p>}
    </Sheet>
  );
}
