import { useState } from 'react';
import { useApp } from '../data';
import { daily } from '../content/daily';
import { prefs } from '../lib/prefs';
import Guide, { GUIDES } from './art/Guide';

/** The day's line and coaching tip. Opens the first time each day, then folds to one line. */
export default function DailyCard() {
  const { today, state } = useApp();
  const [seen, setSeen] = useState(prefs.tipSeen);
  const { quote, tip } = daily(today);
  const who = prefs.guide();
  const name = state.profile?.name?.trim();
  if (seen === today) {
    return (
      <button type="button" onClick={() => { prefs.setTipSeen(''); setSeen(''); }} className="flex min-h-11 w-full items-center gap-2 rounded-2xl border border-line bg-surface px-3 text-left text-sm">
        <span aria-hidden>💬</span><span className="min-w-0 flex-1 truncate italic">{quote}</span><span className="text-xs font-bold text-muted">Show tip</span>
      </button>
    );
  }
  return (
    <section className="art-pop card flex items-end gap-3 rounded-3xl border border-line bg-surface p-4">
      <Guide who={who} pose="wave" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-volt">{GUIDES[who].name}{name ? `, to ${name}` : ''}</p>
        <p className="text-base font-black italic">{quote}</p>
        <p className="mt-2 text-sm"><strong>Today's tip: </strong>{tip}</p>
        <button type="button" onClick={() => { prefs.setTipSeen(today); setSeen(today); }} className="mt-2 min-h-11 rounded-xl bg-raised px-4 text-sm font-bold">Thanks</button>
      </div>
    </section>
  );
}
