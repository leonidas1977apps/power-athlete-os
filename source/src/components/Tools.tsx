import { useState } from 'react';
import { useApp } from '../data';
import { fmtDate } from '../engine/dates';
import { eraseAll } from '../lib/eraseAll';
import { prefs } from '../lib/prefs';
import { Sheet } from './Info';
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

/** A visible badge in the header while the app is in pre-alpha. */
export default function ToolsButton() {
  const [open, setOpen] = useState(false);
  const simulating = prefs.dayOffset();
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label="Pre-alpha testing tools" onClick={() => setOpen(true)} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${simulating ? 'border-warn text-warn' : 'border-line text-muted'}`}>
        {simulating ? `Day +${simulating}` : 'Pre-alpha'}
      </button>
      {open && <Sheet title="Testing tools" onClose={() => setOpen(false)}><TestTools onUsed={() => setOpen(false)} /></Sheet>}
    </>
  );
}
