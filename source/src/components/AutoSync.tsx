import { useEffect, useState } from 'react';
import { useApp } from '../data';
import { autoSync, SYNCED, syncDue } from '../lib/autoSync';
import { hasToken, loadSignIn } from '../lib/googleHealth';
import { Button } from './ui';

/** Syncs on opening, on coming back and while the app is left open, when Google's permission is still good. */
export default function AutoSync() {
  const { today } = useApp();
  useEffect(() => {
    const go = () => { if (!document.hidden && syncDue() && hasToken()) void loadSignIn().then(() => autoSync(today)).catch(() => {}); };
    go();
    const beat = setInterval(go, 5 * 60_000);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(beat); document.removeEventListener('visibilitychange', go); };
  }, [today]);
  return null;
}

/** On Today, when Google needs a tap before it will hand anything over. */
export function SyncNudge() {
  const { today } = useApp();
  const [, redraw] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const wanted = syncDue() && !hasToken();
  useEffect(() => { if (wanted) void loadSignIn().catch(() => {}); }, [wanted]);
  useEffect(() => {
    const done = () => redraw((n) => n + 1);
    addEventListener(SYNCED, done);
    return () => removeEventListener(SYNCED, done);
  }, []);
  if (!wanted) return null;
  const sync = async () => {
    setBusy(true);
    setFailed(false);
    await loadSignIn().catch(() => {});
    setFailed(!(await autoSync(today, true)));
    setBusy(false);
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
      <p className="min-w-0 flex-1 text-sm">{failed ? 'That did not work. Try "Sync Google Health" on the Steps card to see why.' : 'Google Health needs a tap to update.'}</p>
      <Button variant="primary" className="flex-none" disabled={busy} onClick={() => void sync()}>{busy ? 'Syncing…' : 'Update'}</Button>
    </div>
  );
}
