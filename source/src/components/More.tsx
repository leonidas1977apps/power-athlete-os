import { useEffect, useState, type ReactNode } from 'react';
import { prefs } from '../lib/prefs';
import { Expander } from './ui';

/** The lower cards of Today, folded away until asked for. The choice is remembered. */
export default function More({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(prefs.moreOpen);
  // Anything that needs to point at a card in here asks for it to be opened first.
  useEffect(() => {
    const show = () => setOpen(true);
    addEventListener('athlete-os:more', show);
    return () => removeEventListener('athlete-os:more', show);
  }, []);
  return (
    <>
      <div className="text-center">
        <p className="text-sm font-bold">{open ? 'Less' : 'More for today'}</p>
        {!open && <p className="text-xs text-muted">Meals, caffeine, energy and steps</p>}
        <Expander open={open} onToggle={() => { prefs.setMoreOpen(!open); setOpen(!open); }} controls="more-today" label="more for today" />
      </div>
      {open && <div id="more-today" className="space-y-4">{children}</div>}
    </>
  );
}
