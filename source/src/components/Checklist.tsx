import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../data';
import { db } from '../db';
import { checklist, showAgain, type Facts } from '../engine/checklist';
import { hidesNumbers } from '../engine/targets';
import { hasLock } from '../lib/lock';
import { prefs } from '../lib/prefs';
import { loadReminders } from '../lib/reminders';
import Icon, { type IconName } from './Icons';
import { Button, Expander } from './ui';

const ICONS: Record<keyof Facts, IconName> = { hasGoal: 'weight', hasStepGoal: 'steps', food: 'food', synced: 'sync', reminders: 'bell', lock: 'lock', chimes: 'sound', photo: 'camera', backup: 'save' };
const FIRST = 3;

/** Goes to the tab and brings the right part of it into view once it is there. */
function go(tab: string, find: string) {
  location.hash = `#${tab}`;
  if (!find) return;
  // The card may be folded away on Today.
  setTimeout(() => dispatchEvent(new Event('athlete-os:more')), 100);
  let tries = 0;
  // After the new screen has finished fading in, which would otherwise throw the position out.
  const look = () => {
    const el = document.querySelector(`[data-find="${find}"]`);
    if (el) el.scrollIntoView({ block: 'start' });
    else if (++tries < 20) setTimeout(look, 100);
  };
  setTimeout(look, 350);
}

export default function Checklist() {
  const { state, daily } = useApp();
  const photos = useLiveQuery(() => db.photos.count());
  const [dismissed, setDismissed] = useState(prefs.checklistDismissed);
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(false);
  if (photos === undefined || !showAgain(prefs.opens(), dismissed)) return null;
  let list = checklist({
    hasGoal: !!state.profile,
    hasStepGoal: state.stepGoal != null,
    food: daily.some((d) => !d.sample && d.foods?.length),
    synced: prefs.synced(),
    reminders: Object.values(loadReminders()).some((r) => r.on),
    lock: hasLock(),
    chimes: prefs.chimes(),
    photo: photos > 0,
    backup: !!state.lastBackup,
  });
  if (hidesNumbers(state.profile)) list = list.filter((i) => i.id !== 'photo');
  const left = list.filter((i) => !i.done);
  if (!left.length) return null;
  const done = list.length - left.length;
  return (
    <section aria-label="Set-up checklist" className="card rounded-3xl border border-line bg-surface p-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-3 text-left">
        <span aria-hidden className="fab flex h-11 w-11 flex-none items-center justify-center rounded-full text-sm font-black text-on-volt">{done}/{list.length}</span>
        <span className="min-w-0 flex-1 text-sm font-bold">More you can set up<span className="block text-xs font-normal text-muted">{done} of {list.length} done</span></span>
      </button>
      {open && (
        <div id="checklist">
          <ul className="mt-2 divide-y divide-line border-t border-line">
            {(all ? left : left.slice(0, FIRST)).map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => go(i.tab, i.find)} className="flex min-h-14 w-full items-center gap-3 py-1 text-left text-sm font-semibold">
                  <span aria-hidden className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-raised"><Icon name={ICONS[i.id]} className="h-5 w-5 text-volt" /></span>
                  <span className="min-w-0 flex-1">{i.label}</span>
                  <span aria-hidden className="text-lg text-muted">›</span>
                </button>
              </li>
            ))}
          </ul>
          {left.length > FIRST && <button type="button" onClick={() => setAll(!all)} className="min-h-11 text-sm link">{all ? 'Show fewer' : `Show ${left.length - FIRST} more`}</button>}
          <Button className="mt-2 w-full" onClick={() => { prefs.dismissChecklist(prefs.opens()); setDismissed(prefs.opens()); }}>Dismiss</Button>
        </div>
      )}
      <div className="mt-1 -mb-3"><Expander open={open} onToggle={() => setOpen(!open)} controls="checklist" label="the set-up list" /></div>
    </section>
  );
}
