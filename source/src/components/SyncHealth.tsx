import { useState } from 'react';
import GoogleHealth from './GoogleHealth';
import { ImportSheet } from './WorkoutTracker';
import type { Imported } from '../engine/watch';
import { Button } from './ui';

/** Sync from wherever the numbers are shown, without going to the workout tracker first. */
export default function SyncHealth() {
  const [syncing, setSyncing] = useState(false);
  const [found, setFound] = useState<{ workouts: Imported[]; note: string } | null>(null);
  const [message, setMessage] = useState('');
  return (
    <>
      <Button className="mt-3 w-full" onClick={() => { setMessage(''); setSyncing(true); }}>Sync Google Health</Button>
      {message && <p role="status" className="mt-2 text-sm text-muted">{message}</p>}
      {syncing && <GoogleHealth onClose={() => setSyncing(false)} onFound={(workouts, note) => { setSyncing(false); setFound({ workouts, note }); }} />}
      {found && <ImportSheet found={found.workouts} note={found.note} onClose={() => setFound(null)} onDone={(m) => { setFound(null); setMessage(m); }} />}
    </>
  );
}
