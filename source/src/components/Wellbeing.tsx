import { useState } from 'react';
import { useApp } from '../data';
import { saveDaily } from '../db';
import { fmtDate } from '../engine/dates';
import Icon from './Icons';
import { Button, Card, Field } from './ui';

export const MOODS = [['face1', 'Really low'], ['face2', 'Low'], ['face3', 'Okay'], ['face4', 'Good'], ['face5', 'Great']] as const;

const REPLIES = [
  'That sounds hard. Be gentle with yourself today; a short walk or a chat with someone you trust can help.',
  'Sorry it is a heavy one. Small and kind is enough today.',
  'That is perfectly fine. Thank you for checking in.',
  'Good to hear. Notice what helped.',
  'Brilliant. Enjoy it.',
];

export default function Wellbeing({ date }: { date: string }) {
  const { daily } = useApp();
  const log = daily.find((d) => d.date === date);
  const [journal, setJournal] = useState(log?.journal ?? '');
  const [saved, setSaved] = useState(false);
  const mood = log?.mood;
  const earlier = daily.filter((d) => d.date < date && (d.mood || d.journal)).slice(-14).reverse();
  // Three low days out of the last five check-ins is worth a gentle word.
  const recent = daily.filter((d) => d.mood && d.date <= date).slice(-5);
  const struggling = mood === 1 || recent.filter((d) => d.mood! <= 2).length >= 3;
  return (
    <Card title="How are you feeling?" info="wellbeing">
      <div role="radiogroup" aria-label="Mood out of five" className="grid grid-cols-5 gap-2">
        {MOODS.map(([face, label], i) => (
          <button key={label} type="button" role="radio" aria-checked={mood === i + 1} aria-label={`${i + 1} of 5, ${label}`} onClick={() => void saveDaily(date, { mood: mood === i + 1 ? undefined : i + 1 })}
            className={`flex min-h-14 items-center justify-center rounded-2xl border ${mood === i + 1 ? 'border-volt bg-volt/15 text-volt' : 'border-line bg-raised text-muted'}`}>
            <Icon name={face} className="h-8 w-8" />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-xs text-muted"><span>{MOODS[0][1]}</span><span>{MOODS[4][1]}</span></div>
      {mood && <p role="status" className="mt-3 text-sm"><strong>{MOODS[mood - 1][1]}.</strong> {REPLIES[mood - 1]}</p>}
      {struggling && <p className="mt-2 rounded-xl border border-s1 bg-s1/10 p-3 text-sm">If things have felt heavy for a while, please talk to your GP or someone you trust. In the UK and Ireland, Samaritans are free on 116 123, day or night. In an emergency, call 999.</p>}
      <div className="mt-3">
        <Field label="Journal (private, only on this device)">
          <textarea rows={6} maxLength={255} value={journal} placeholder="What is on your mind?" aria-describedby="journal-count" onChange={(e) => { setJournal(e.target.value); setSaved(false); }} />
        </Field>
        <p id="journal-count" className={`mt-1 text-right text-xs tabular-nums ${journal.length >= 255 ? 'font-semibold text-warn' : 'text-muted'}`}>{journal.length} / 255</p>
        <Button className="mt-2 w-full" variant="primary" disabled={journal.trim() === (log?.journal ?? '')} onClick={() => void saveDaily(date, { journal: journal.trim() || undefined }).then(() => setSaved(true))}>Save entry</Button>
        {saved && <p role="status" className="mt-2 text-sm font-semibold text-volt">✓ Saved.</p>}
      </div>
      {earlier.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Earlier check-ins</summary>
          <ul className="divide-y divide-line">
            {earlier.map((d) => (
              <li key={d.date} className="py-2">
                <p className="font-semibold">{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}{d.mood ? ` · ${MOODS[d.mood - 1][1]}` : ''}</p>
                {d.journal && <p className="whitespace-pre-line text-muted">{d.journal}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
