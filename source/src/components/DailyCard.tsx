import { useState } from 'react';
import { useApp } from '../data';
import { TIPS, daily } from '../content/daily';
import { prefs } from '../lib/prefs';
import Guide from './art/Guide';
import { aiCoach } from '../lib/coach';
import { Button } from './ui';
import Icon from './Icons';

/** The day's line and coaching tip. Opens the first time each day, then folds to one line. */
export default function DailyCard() {
  const { today, state } = useApp();
  const [seen, setSeen] = useState(prefs.tipSeen);
  const { quote, tip } = daily(today);
  const who = prefs.guide();
  const [skip, setSkip] = useState(0);
  const shown = TIPS[(TIPS.indexOf(tip) + skip) % TIPS.length];
  const name = state.profile?.name?.trim();
  if (seen === today) {
    return (
      <button type="button" onClick={() => { prefs.setTipSeen(''); setSeen(''); }} className="flex min-h-11 w-full items-center gap-2 rounded-2xl border border-line bg-surface px-3 text-left text-sm">
        <span aria-hidden>💬</span><span className="min-w-0 flex-1 truncate italic">{quote}</span><span className="text-xs font-bold text-muted">Show tip</span>
      </button>
    );
  }
  return (
    // The drawn buddy stands on the bottom edge; a coach's picture lines up with the first line of text.
    <section className={`art-pop card flex gap-3 rounded-3xl border border-line bg-surface p-4 ${aiCoach() ? 'items-start' : 'items-end'}`}>
      <Guide who={who} pose="wave" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-volt">Hey, {name || 'there'}</p>
        <p className="text-base font-black italic">{quote}</p>
        <p className="mt-2 text-sm" aria-live="polite"><strong>{skip ? 'Another tip: ' : "Today's tip: "}</strong>{shown}</p>
        <div className="mt-3 flex justify-end gap-2">
          <Button aria-label="Got it, close the tip" title="Got it" onClick={() => { prefs.setTipSeen(today); setSeen(today); setSkip(0); }}><Icon name="thumb" className="h-5 w-5" /></Button>
          <Button variant="primary" onClick={() => setSkip((n) => n + 1)}>Next tip</Button>
        </div>
      </div>
    </section>
  );
}
