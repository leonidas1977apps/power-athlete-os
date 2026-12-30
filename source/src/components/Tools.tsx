import { useState } from 'react';
import { useApp } from '../data';
import { fmtDate } from '../engine/dates';
import { PATTERNS, type Pattern } from '../engine/sample';
import { demoPattern, exitDemo, startDemo } from '../lib/demo';
import { removeSample } from '../lib/sampleData';
import { eraseAll } from '../lib/eraseAll';
import { prefs } from '../lib/prefs';
import { Sheet } from './Info';
import ClearData from './ClearData';
import { Button, Modal } from './ui';

/** Ways to try the app out: move through days, see the first run again, or start from nothing. */
export function TestTools({ onUsed }: { onUsed?: () => void }) {
  const { today } = useApp();
  const [confirm, setConfirm] = useState(false);
  const offset = prefs.dayOffset();
  const go = (hash: string) => { onUsed?.(); location.hash = hash; };
  return (
    <div className="space-y-2">
      <p className="text-sm">The app thinks today is <strong>{fmtDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>{offset ? ` (${offset} day${offset === 1 ? '' : 's'} ahead)` : ''}.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={() => prefs.setDayOffset(offset + 1)}>Simulate next day</Button>
        <Button disabled={!offset} onClick={() => prefs.setDayOffset(0)}>Back to real date</Button>
        <Button onClick={() => go('#intro')}>Replay intro</Button>
        <Button onClick={() => { prefs.setTourDue(true); onUsed?.(); location.hash = '#today'; location.reload(); }}>Replay coach marks</Button>
        <Button className="col-span-2" onClick={() => go('#setup')}>Run setup again</Button>
      </div>
      <DemoMode />
      <ClearData />
      <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}>Erase all data and start again</Button>
      {confirm && (
        <Modal title="Start again from the beginning?" actions={<><Button variant="primary" onClick={() => setConfirm(false)}>Keep my data</Button><Button variant="danger" onClick={() => void eraseAll()}>Erase everything</Button></>}>
          <p>This deletes every log, photo, result and setting in this app on this device, including your API key. It cannot be undone.</p>
          <p className="text-muted">If you might want it back, save a backup first under Plan. Photos are not part of backups.</p>
        </Modal>
      )}
    </div>
  );
}

function DemoMode() {
  const { today, daily } = useApp();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const showing = demoPattern();
  // Left behind by the earlier "sample month", which wrote into your own records.
  const old = showing ? 0 : daily.filter((d) => d.sample).length;
  const start = async (pattern: Pattern) => {
    setBusy(true);
    try {
      await startDemo(pattern, today);
    } catch (e) {
      setMessage(`▲ Demo did not start: ${(e as Error).message}`);
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <p className="text-sm font-bold">Demo mode: a month of made-up records</p>
      <div className="grid grid-cols-2 gap-2">
        {PATTERNS.map((p) => <Button key={p.value} variant={showing === p.value ? 'primary' : 'ghost'} disabled={busy} onClick={() => void start(p.value)}>{p.value === 'onTrack' ? 'On track' : 'Off track'}</Button>)}
      </div>
      {showing && <Button className="w-full" onClick={() => void exitDemo()}>Leave demo mode</Button>}
      {old > 0 && <Button className="w-full" onClick={() => void removeSample().then(() => setMessage('✓ Old sample data removed.'))}>Remove old sample data ({old} days)</Button>}
      <p role="status" className="text-sm">{message}</p>
      <p className="text-xs text-muted">Every screen is filled in for a fictitious person. Your own records are kept separately and come back when you leave. Anything you change in the demo is thrown away.</p>
    </div>
  );
}

/** A visible badge in the header while the app is in pre-alpha. */
export default function ToolsButton() {
  const [open, setOpen] = useState(false);
  const simulating = prefs.dayOffset();
  const demo = !!demoPattern();
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label="Dev tools" onClick={() => setOpen(true)} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${demo || simulating ? 'border-warn text-warn' : 'border-line text-muted'}`}>
        {demo ? 'Demo' : simulating ? `Day +${simulating}` : 'Dev'}
      </button>
      {open && <Sheet title="Dev tools" onClose={() => setOpen(false)}><TestTools onUsed={() => setOpen(false)} /></Sheet>}
    </>
  );
}
