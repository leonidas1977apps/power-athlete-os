import { useEffect, useState } from 'react';
import { diagnose, release } from '../lib/dbGuard';
import { Button } from './ui';

/** Shown when the records do not arrive. The app still appears by itself if they do. */
export default function StuckRecords() {
  const [report, setReport] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { void diagnose(setReport); }, []);

  return (
    <div role="alert" className="mx-auto max-w-sm space-y-3 p-6">
      <h1 className="text-xl font-black">Your records are slow to open</h1>
      <p className="text-sm text-muted">Something is holding on to them, often an older copy of the app that the phone kept running. Nothing has been lost.</p>
      <Button variant="primary" onClick={() => { release(); location.reload(); }}>Try again</Button>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Close any browser tab that has Apex open, then try again.</li>
        <li>On Android: Settings, Apps, Chrome, <b>Force stop</b>. Then open Apex.</li>
        <li>Still stuck? Restart the phone.</li>
      </ol>
      <p className="text-sm font-semibold">Do not uninstall or clear data: that can erase your records.</p>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Details for reporting this</summary>
        <pre className="max-h-64 overflow-auto rounded-xl border border-line bg-surface p-3 text-xs whitespace-pre-wrap break-words select-all">{report || 'Checking…'}</pre>
        <Button className="mt-2" disabled={!report} onClick={() => { void navigator.clipboard?.writeText(report).then(() => setCopied(true), () => {}); }}>
          {copied ? 'Copied' : 'Copy details'}
        </Button>
      </details>
    </div>
  );
}
