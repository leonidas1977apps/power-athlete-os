import { useState } from 'react';
import { useApp } from '../data';
import { trainingAdvice, FOCUS } from '../engine/coach';
import { addDays } from '../engine/dates';
import { dayPlan } from '../engine/plan';
import { dnaPlan } from '../engine/dnaPlan';
import { readiness } from '../engine/readiness';
import { starterReason } from '../engine/starter';
import { GOALS } from '../engine/targets';
import { getKey, provider } from '../lib/aiSettings';
import { Button } from './ui';

/** What kind of session suits today. Worked out on the device; a second opinion from AI only when asked. */
export default function TrainingAdvice({ compact = false }: { compact?: boolean }) {
  const { daily, state, protocol, today, genetics } = useApp();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const p = state.profile;
  const log = daily.find((d) => d.date === today);
  const plan = dayPlan(today, { state, protocol, today });
  const ready = readiness(daily, today, protocol);
  const starter = starterReason(p);
  const caution = !!p?.health.some((h) => h === 'condition' || h === 'diabetes');
  const { focus, why } = trainingAdvice({
    goal: p?.goal ?? 'fitness', age: p?.age ?? 30, charge: log?.charge, level: ready.level, deload: plan.meso.isDeload, dna: dnaPlan(genetics),
    yesterdayHigh: daily.find((d) => d.date === addDays(today, -1))?.intensity === 'H', starter, caution,
  });
  const { title, how } = FOCUS[focus];
  // Health flags never leave the device, so the second opinion is offered only where none apply.
  const askable = !!getKey() && !starter && !p?.health.length && (p?.age ?? 0) >= 18;

  const ask = async () => {
    setBusy(true);
    setReply('');
    const recent = Array.from({ length: 7 }, (_, i) => daily.find((d) => d.date === addDays(today, -i - 1))).map((d, i) => `${i + 1} days ago: ${d?.intensity ?? (d?.workout?.length ? 'trained, intensity not recorded' : 'nothing logged')}`);
    const facts = { goal: GOALS[p?.goal ?? 'fitness'].label, readinessScoreOutOf100: log?.charge ?? null, sleepMinutes: log?.sleepMin ?? null, recentIntensity: recent, onDeviceSuggestion: title };
    try {
      const { askAI } = await import('../lib/ai');
      setReply((await askAI([{ type: 'text', text: `You advise an adult on what type of training to do today: recovery, deload, cardio, volume, heavy or intense. The person chooses the exercises and body area. Answer in under 80 words, in British English, plain text, with no medical claims. Facts: ${JSON.stringify(facts)}` }])).slice(0, 700));
    } catch (e) {
      setReply((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={compact ? 'rounded-2xl border border-volt p-3' : ''}>
      <p className={compact ? 'font-black' : 'text-2xl font-black'}>{title}</p>
      <p className="text-sm">{how}</p>
      <p className="mt-1 text-xs text-muted">{why.join(' ')}</p>
      {!compact && log?.charge == null && <Button className="mt-2" onClick={() => dispatchEvent(new CustomEvent('athlete-os:log', { detail: 'body' }))}>Add readiness score</Button>}
      {!compact && askable && (
        <>
          <Button className="mt-2 ml-0 block" disabled={busy} onClick={ask}>{busy ? 'Asking…' : `Ask ${provider().company} for a second opinion`}</Button>
          <p className="mt-1 text-xs text-muted">Sends your goal, readiness score, sleep and last week's effort levels. No name or health answers.</p>
          {reply && <p role="status" className="mt-2 rounded-xl bg-raised p-3 text-sm">{reply}</p>}
        </>
      )}
    </div>
  );
}
