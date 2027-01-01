import { useState } from 'react';
import { useApp } from '../data';
import { fmtDate } from '../engine/dates';
import { PATTERNS, type Pattern } from '../engine/sample';
import { demoPattern, exitDemo, startDemo } from '../lib/demo';
import { removeSample } from '../lib/sampleData';
import { eraseAll } from '../lib/eraseAll';
import { prefs } from '../lib/prefs';
import Icon from './Icons';
import ClearData from './ClearData';
import { Button, Modal } from './ui';

/** Ways to try the app out: move through days, see the first run again, or start from nothing. */
export function TestTools() {
  const { today } = useApp();
  const [confirm, setConfirm] = useState(false);
  const offset = prefs.dayOffset();
  const go = (hash: string) => { location.hash = hash; };
  return (
    <div className="space-y-2">
      <p className="text-sm">The app thinks today is <strong>{fmtDate(today, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>{offset ? ` (${offset} day${offset === 1 ? '' : 's'} ahead)` : ''}.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" onClick={() => prefs.setDayOffset(offset + 1)}>Simulate next day</Button>
        <Button disabled={!offset} onClick={() => prefs.setDayOffset(0)}>Back to real date</Button>
        <Button className="col-span-2" onClick={() => go('#start')}>Choose Classic or Enhanced again</Button>
        <Button onClick={() => go('#intro')}>Replay intro</Button>
        <Button onClick={() => { prefs.setTourDue(true); location.hash = '#today'; location.reload(); }}>Replay coach marks</Button>
        <Button className="col-span-2" onClick={() => go('#setup')}>Run setup again</Button>
      </div>
      <DemoMode />
      <ClearData />
      <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}>Erase all data and start again</Button>
      {confirm && (
        <Modal title="Start again from the beginning?" actions={<><Button variant="primary" onClick={() => setConfirm(false)}>Keep my data</Button><Button variant="danger" onClick={() => void eraseAll()}>Erase everything</Button></>}>
          <p>This deletes every log, photo, result and setting in this app on this device, including your API key. It cannot be undone.</p>
          <p className="text-muted">If you might want it back, save a backup first in your account. Photos are not part of backups.</p>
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

/** Folded away at the foot of Plan until it is wanted. The app is still being developed. */
export function DevTools() {
  const [open, setOpen] = useState(false);
  const simulating = prefs.dayOffset();
  const demo = !!demoPattern();
  return (
    <section data-find="dev" className="card rounded-3xl border border-line bg-surface">
      <button type="button" aria-expanded={open} aria-controls="dev-tools" onClick={() => setOpen(!open)} className="flex min-h-14 w-full flex-col items-center p-4 pb-2 text-left">
        <span className="w-full"><span className="block text-sm font-bold">Dev tools</span><span className="block text-xs text-muted">{demo ? 'Demo mode is on' : simulating ? `The app is ${simulating} day${simulating === 1 ? '' : 's'} ahead` : 'For testing: simulate days, demo records and resets'}</span></span>
        <Icon name="chevron" className={`mt-2 h-5 w-5 text-muted ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div id="dev-tools" className="border-t border-line p-4"><TestTools /></div>}
    </section>
  );
}
