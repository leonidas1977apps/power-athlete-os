import { useState } from 'react';
import { useApp } from '../data';
import { fmtDate } from '../engine/dates';
import { PATTERNS, sampleMonth, type Pattern } from '../engine/sample';
import { DEFAULT_GOAL } from '../engine/water';
import { addSample, removeSample } from '../lib/sampleData';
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
      <SampleData />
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

function SampleData() {
  const { today, state, daily, supplements } = useApp();
  const [message, setMessage] = useState('');
  const present = daily.filter((d) => d.sample).length;
  const add = async (pattern: Pattern) => {
    const supplementIds = state.extras === false ? [] : supplements.blocks.flatMap((b) => b.items.filter((i) => i.enabled !== false && i.modes.includes('fed')).map((i) => i.id));
    try {
      const n = await addSample(sampleMonth({ pattern, today, profile: state.profile, waterGoal: prefs.waterGoal() || DEFAULT_GOAL, supplementIds }));
      setMessage(`✓ Added ${n} days. See Trends, then Reports.`);
    } catch (e) {
      setMessage(`▲ Not added: ${(e as Error).message}`);
    }
  };
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <p className="text-sm font-bold">Sample month, for trying out reports</p>
      <div className="grid grid-cols-2 gap-2">{PATTERNS.map((p) => <Button key={p.value} onClick={() => void add(p.value)}>{p.label}</Button>)}</div>
      {present > 0 && <Button className="w-full" onClick={() => void removeSample().then(() => setMessage('✓ Sample data removed.'))}>Remove sample data ({present} days)</Button>}
      <p role="status" className="text-sm">{message}</p>
      <p className="text-xs text-muted">Fills the last 30 days up to yesterday. Days you have recorded yourself are left alone. Removing it also removes anything you add to a sample day.</p>
    </div>
  );
}

/** A visible badge in the header while the app is in pre-alpha. */
export default function ToolsButton() {
  const [open, setOpen] = useState(false);
  const simulating = prefs.dayOffset();
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label="Dev tools" onClick={() => setOpen(true)} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${simulating ? 'border-warn text-warn' : 'border-line text-muted'}`}>
        {simulating ? `Day +${simulating}` : 'Dev'}
      </button>
      {open && <Sheet title="Dev tools" onClose={() => setOpen(false)}><TestTools onUsed={() => setOpen(false)} /></Sheet>}
    </>
  );
}
