import { useState } from 'react';
import { useApp, useNow } from '../data';
import { patchState } from '../db';
import { atTime, fmtDate, fmtDuration, localDate } from '../engine/dates';
import { fastStartWarnings, type DayPlan } from '../engine/plan';
import EatingCard from './Eating';
import FastStages from './FastStages';
import { Badge, Banner, Button, Card, Field, Modal } from './ui';

const hhmm = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return `${localDate(d)}T${hhmm(d)}`;
};

/** Today shows where the fast stands; Log passes `controls` to start, edit and end it. */
export default function FastingCard({ plan, controls }: { plan: DayPlan; controls?: boolean }) {
  const { state, protocol, foods, daily, today } = useApp();
  const avoid = [...foods.foods.filter((f) => f.uml >= foods.tiers.redMin).map((f) => f.name), ...protocol.refeed.avoid];
  const now = useNow(15_000);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const fast = state.activeFast;

  const start = () => {
    setConfirm(null);
    void patchState({ activeFast: { startedAt: new Date().toISOString(), targetHours: protocol.fasting.targetHours } });
  };
  // Always confirm: a stray tap should never start a 36 h fast.
  const requestStart = () => setConfirm(fastStartWarnings(new Date(), { state, protocol, daily }));

  if (fast) {
    const started = new Date(fast.startedAt).getTime();
    const elapsed = now.getTime() - started;
    const target = started + fast.targetHours * 3_600_000;
    const priming = target - 30 * 60_000;
    const hours = elapsed / 3_600_000;
    return (
      <Card title="Fast in progress" info="eatingWindow" right={<Badge tone="volt">Target {Number(fast.targetHours.toFixed(1))} h</Badge>}>
        <p className="text-4xl font-black tabular-nums">{fmtDuration(elapsed)}</p>
        <p className="text-sm">{now.getTime() < target ? `Re-feed in ${fmtDuration(target - now.getTime())}, at ${hhmm(new Date(target))} on ${fmtDate(localDate(new Date(target)), { weekday: 'short' })}.` : 'Target reached: re-feed now.'}</p>
        <div className="my-3 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-volt" style={{ width: `${Math.min(100, (elapsed / (target - started)) * 100)}%` }} /></div>
        {hours >= protocol.fasting.maxHours && <Banner tone="critical" title={`Past the ${protocol.fasting.maxHours} h maximum: break the fast now.`} />}
        {now.getTime() >= priming
          ? <Banner tone="good" title="Priming now"><p>{protocol.refeed.priming}</p></Banner>
          : <p className="text-sm text-muted">Priming at {hhmm(new Date(priming))} (T-30 min).</p>}
        {hours >= protocol.fasting.electrolyteAfterHours && <p className="mt-2 text-sm text-warn">Over {protocol.fasting.electrolyteAfterHours} h: 1/4 tsp salt / electrolytes every 4 to 6 h. No training beyond an easy walk.</p>}
        <FastStages hours={hours} />
        {!controls && <a href="#log" className="mt-3 inline-block text-sm font-semibold underline">End or edit this fast under Log</a>}
        {controls && <><div className="mt-3">
          <Field label="Fast started (edit if you forgot to tap Start)">
            <input type="datetime-local" value={toLocalInput(fast.startedAt)} max={toLocalInput(now.toISOString())}
              onChange={(e) => e.target.value && patchState({ activeFast: { ...fast, startedAt: new Date(e.target.value).toISOString() } })} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => patchState({ activeFast: null, lastFast: { startedAt: fast.startedAt, endedAt: new Date().toISOString() } })}>Break fast now</Button>
          {now.getTime() < priming && <Button onClick={() => patchState({ activeFast: { ...fast, targetHours: hours + 0.5 } })}>Prime now, eat in 30 min</Button>}
          <Button onClick={() => patchState({ activeFast: null })}>Discard</Button>
        </div></>}
      </Card>
    );
  }

  const extended = !state.profile || state.profile.eating === 'programme';
  const ask = confirm && (
    <Modal title={`Start a ${protocol.fasting.targetHours} h fast now?`} actions={<><Button variant={confirm.length ? 'primary' : 'ghost'} onClick={() => setConfirm(null)}>Don't start</Button><Button variant={confirm.length ? 'ghost' : 'primary'} onClick={start}>{confirm.length ? 'Start anyway' : 'Start fast'}</Button></>}>
      {confirm.map((w) => <p key={w}>▲ {w}</p>)}
      <p className="text-muted">Rest or an easy Zone 2 walk only while fasting.</p>
    </Modal>
  );

  // Everyday patterns have their own card, built on the person's own times.
  if (plan.nutrition === '18:6' || plan.nutrition === '16:8') {
    return (
      <EatingCard>
        {extended && controls && <Button className="mt-3" onClick={requestStart}>Start extended fast</Button>}
        {ask}
      </EatingCard>
    );
  }

  let title = 'Eating window';
  let line = '';
  if (plan.nutrition === 'omad') {
    const w = protocol.windows[plan.nutrition];
    const open = atTime(now, w.start).getTime();
    const close = atTime(now, w.end).getTime();
    const t = now.getTime();
    line = t < open ? `Opens in ${fmtDuration(open - t)} (${w.start}).` : t < close ? `Open: closes in ${fmtDuration(close - t)} (${w.end}).` : `Closed. Opens in ${fmtDuration(open + 86_400_000 - t)}.`;
  } else if (plan.nutrition === 'fast') {
    title = '36 to 40 h fast scheduled';
    line = 'Rest or an easy Zone 2 walk only. Start the timer from your last meal.';
  } else {
    title = 'Re-Feed protocol';
  }

  return (
    <Card title={title} info="eatingWindow">
      {line && <p className="text-lg font-bold">{line}</p>}
      {plan.nutrition !== 'refeed' && <FastStages />}
      {plan.nutrition === 'refeed' && (
        <div className="space-y-2 text-sm">
          <p><strong>1. Priming.</strong> {protocol.refeed.priming}</p>
          <p><strong>2. First meal.</strong> {protocol.refeed.firstMeal}</p>
          {avoid.length > 0 && <p className="text-warn"><strong>Avoid:</strong> {avoid.join(', ')}.</p>}
        </div>
      )}
      {!controls && (!state.profile || state.profile.eating === 'programme') && <a href="#log" className="mt-3 inline-block text-sm font-semibold underline">Start an extended fast under Log</a>}
      {controls && (!state.profile || state.profile.eating === 'programme') && <Button className="mt-3" variant={plan.nutrition === 'fast' ? 'primary' : 'ghost'} onClick={requestStart}>Start extended fast</Button>}
      {ask}
    </Card>
  );
}
