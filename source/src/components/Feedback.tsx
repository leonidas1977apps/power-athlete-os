// Watches the records and marks what has just happened, however it was entered.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../data';
import { momentBetween, weightMarks, type Moment, type Snapshot } from '../engine/moments';
import { currentStreak, scoreDay } from '../engine/streaks';
import { demoPattern } from '../lib/demoFlag';
import { hidesNumbers } from '../engine/targets';
import { feel } from '../lib/feel';
import { prefs } from '../lib/prefs';
import Celebration, { type Party } from './Celebration';
import { useStreakData } from './Streak';

/** True the first time a moment is claimed, so ticking something off and on again is not praised twice. */
function claim(key: string) {
  const full = `${demoPattern() ? 'demo:' : ''}${key}`;
  const had = prefs.celebrated();
  if (had.includes(full)) return false;
  prefs.setCelebrated([...had, full].slice(-60));
  return true;
}

function partyFor(m: Moment, losing: boolean): Party | null {
  if (m.kind === 'day') return { mark: 'diamond', title: 'Diamond day', text: 'All done. That is today sorted.', close: 'Done', cue: 'day' };
  if (m.kind === 'streak') return { mark: 'gold', title: m.days === 7 ? 'A full week' : `${m.days} days in a row`, text: `${m.days === 7 ? 'Seven days in a row. ' : ''}Turning up is what moves everything else.`, close: 'Keep going', cue: 'milestone' };
  if (m.kind === 'target') {
    return { mark: 'star', title: 'Target reached', text: losing ? 'Next comes holding it, not cutting further.' : 'Next comes keeping it.', link: { label: 'Change my goal', href: '#setup' }, close: 'Not now', cue: 'milestone' };
  }
  return null;
}

export default function Feedback() {
  const data = useStreakData();
  const { state } = useApp();
  const { daily, scans, protocol, supplements, waterGoal, today } = data;
  const snapshot = useMemo<Snapshot & { names: Record<string, string> }>(() => {
    const day = scoreDay(today, data);
    return {
      date: today,
      records: JSON.stringify([daily, scans]),
      done: day.goals.filter((g) => g.done).map((g) => g.key),
      names: Object.fromEntries(day.goals.map((g) => [g.key, g.label])),
      total: day.goals.length,
      entered: day.medal != null,
      streak: currentStreak(data),
      ...weightMarks(state.profile, scans, today),
    };
    // `data` is a new object every time; its parts say when something has really changed.
  }, [daily, scans, state, protocol, supplements, waterGoal, today]);

  const last = useRef(snapshot);
  const [note, setNote] = useState<{ text: string; id: number } | null>(null);
  const [party, setParty] = useState<Party | null>(null);
  const losing = state.profile?.goal === 'lose';

  useEffect(() => {
    // One entry can write twice, such as a weigh-in and the day's record, so wait for it to settle.
    const settle = setTimeout(() => {
      const before = last.current;
      last.current = snapshot;
      const m = momentBetween(before, snapshot);
      if (!m) return;
      const say = (text: string) => setNote({ text, id: Date.now() });
      const plain = () => feel('save');
      if (m.kind === 'saved') return plain();
      if (m.kind === 'goal') {
        const keys = m.keys.filter((k) => claim(`goal:${snapshot.date}:${k}`));
        if (!keys.length) return plain();
        feel('goal');
        const names = keys.map((k, i) => (i ? snapshot.names[k].toLowerCase() : snapshot.names[k])).join(' and ');
        return say(`${names} done. ${m.left} to go.`);
      }
      if (m.kind === 'step') {
        if (!claim(`step:${m.kg}`)) return plain();
        feel('goal');
        return say(`${m.kg} kg reached. A real step.`);
      }
      if (!claim(m.kind === 'target' ? `target:${m.kg}` : `${m.kind}:${snapshot.date}`)) return plain();
      // No streak or weight praise after an eating disorder history.
      if (hidesNumbers(state.profile)) return plain();
      const next = partyFor(m, losing)!;
      if (!prefs.party()) { feel('goal'); return say(`${next.title}.`); }
      // Let the tick and the circle be seen first.
      setTimeout(() => { feel(next.cue); setParty(next); }, 450);
    }, 150);
    return () => clearTimeout(settle);
  }, [snapshot, losing]);

  useEffect(() => {
    if (!note) return;
    const hide = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(hide);
  }, [note]);

  return createPortal(
    <>
      {/* At the top, where it covers nothing that needs tapping. */}
      <div role="status" className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] z-[60] mx-auto max-w-md">
        {note && <p key={note.id} className="enter-drop rounded-2xl bg-ink px-4 py-3 text-sm font-bold text-bg shadow-lg shadow-black/40">{note.text}</p>}
      </div>
      {party && <Celebration party={party} onClose={() => setParty(null)} />}
    </>,
    document.body,
  );
}
