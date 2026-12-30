import { useEffect, useState } from 'react';
import { useApp } from '../data';
import type { Imported } from '../engine/watch';
import { clientId, loadSignIn, saveClientId, syncWorkouts } from '../lib/googleHealth';
import { Sheet } from './Info';
import { Button, Field } from './ui';

export default function GoogleHealth({ onClose, onFound }: { onClose: () => void; onFound: (found: Imported[]) => void }) {
  const { today } = useApp();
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
    syncWorkouts(today).then(onFound, (e: Error) => { setError(e.message); setBusy(false); });
  };

  return (
    <Sheet title="Google Health" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button>{saved
      ? <Button variant="primary" disabled={!ready || busy} onClick={sync}>{busy ? 'Syncing…' : 'Sign in and sync'}</Button>
      : <Button variant="primary" disabled={!typed.trim()} onClick={save}>Save ID</Button>}</>}>
      <p>Brings in your workouts from the last 90 days. APEX only reads them, and contacts Google only when you sync.</p>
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
