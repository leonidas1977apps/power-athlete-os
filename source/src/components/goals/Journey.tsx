// The goal, made something to look forward to: a countdown, the road there, the next flag and what to do now.
import { useState } from 'react';
import { useApp } from '../../data';
import { patchState } from '../../db';
import { activeInjuries, areaLabel } from '../../engine/journal';
import { addDays, diffDays, fmtDate, mondayOf } from '../../engine/dates';
import { hasTarget, type Journey as Road, type Status } from '../../engine/journey';
import { PACES } from '../../engine/targets';
import { attendance } from '../../engine/week';
import { askLeonidas } from '../Coach';
import { coachName } from '../../lib/coachName';
import { Button, Card, Segmented } from '../ui';
import { useGoals } from './useGoals';
import Trajectory from './Trajectory';

const STATUS: Record<Status, [label: string, tone: string, line: string]> = {
  early: ['Building your line', 'text-muted', 'A few more weigh-ins over two weeks and your real pace appears here.'],
  onTrack: ['On course', 'text-good', 'Your last four weeks match the plan. Keep doing what you are doing.'],
  ahead: ['Faster than planned', 'text-warn', 'Quicker is not better. Check you are eating enough and recovering well.'],
  slower: ['Behind the plan', 'text-warn', 'Still the right direction. One small change is usually enough.'],
  drifting: ['Heading the other way', 'text-warn', 'A few weeks can do that. Look at sleep, steps and the food diary first.'],
  there: ['Target reached', 'text-good', 'The next job is holding it.'],
};
const PACE_NAMES: Record<number, string> = { 0.25: 'Gentle', 0.5: 'Steady', 0.75: 'Brisk' };

/** Sessions completed this week against the plan: the part of any goal that is in your hands today. */
function Week() {
  const { daily, state, today } = useApp();
  const planned = state.profile?.sessions ?? 3;
  const monday = mondayOf(today);
  const done = daily.filter((d) => d.date >= monday && d.date <= today).reduce((n, d) => n + attendance(d), 0);
  return (
    <div>
      <p className="flex justify-between gap-2 text-sm"><span className="font-bold">Completed training sessions</span><span className="tabular-nums">{done} of {planned}</span></p>
      <div aria-hidden className="mt-1.5 flex gap-1">{Array.from({ length: Math.max(planned, 1) }, (_, i) => <span key={i} className={`h-2.5 flex-1 rounded-full ${i < done ? 'fab' : 'bg-raised'}`} />)}</div>
      <p className="mt-1 text-xs text-muted">{done >= planned ? 'Week complete. Rest counts too.' : `${planned - done} to go by ${fmtDate(addDays(monday, 6), { weekday: 'long' })}.`}</p>
    </div>
  );
}

function Events() {
  const { state, today } = useApp();
  const next = (state.events ?? []).filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2);
  if (!next.length) return null;
  return (
    <ul className="flex gap-2">
      {next.map((e) => {
        const days = diffDays(e.date, today);
        return (
          <li key={e.id} className="min-w-0 flex-1 rounded-2xl bg-raised p-3">
            <p className="text-2xl font-black tabular-nums">{days === 0 ? 'Today' : days}<span className="ml-1 text-xs font-semibold text-muted">{days === 0 ? '' : days === 1 ? 'day' : 'days'}</span></p>
            <p className="truncate text-xs font-semibold">{e.name}</p>
          </li>
        );
      })}
    </ul>
  );
}

function TargetRoad({ road, pace, setPace }: { road: Road; pace: number | undefined; setPace: (p: number | undefined) => void }) {
  const { state, today } = useApp();
  const next = road.marks.findIndex((m) => !m.reached);
  const [mark, setMark] = useState<number | null>(null);
  const shown = road.marks[Math.min(mark ?? Math.max(0, next), road.marks.length - 1)];
  const [label, tone, line] = STATUS[road.status];
  const p = state.profile!;
  const active = activeInjuries(state.injuries, today);
  const to = (kg: number) => Math.abs(kg - road.nowKg).toFixed(1);
  const question = `My goal is ${road.targetKg} kg and I am ${road.nowKg} kg now. What should I fine tune to get there by ${fmtDate(road.eta)}?`;
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="-ml-[0.05em] text-6xl leading-none font-black tracking-tight">{road.status === 'there' ? '✓' : road.daysLeft}</span>
        <span className="text-base font-semibold text-muted">{road.status === 'there' ? 'you are there' : `days to ${road.targetKg} kg`}</span>
      </p>
      <div>
        <p className={`mb-1.5 text-sm font-bold ${tone}`}>{label}</p>
        <div aria-hidden className="h-3 overflow-hidden rounded-full bg-raised"><div className="fab h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${Math.max(2, road.share * 100)}%` }} /></div>
        <p className="mt-1.5 text-sm text-muted tabular-nums">{Math.round(road.share * 100)}% of the way</p>
      </div>
      <p className="text-sm">{line}</p>
      <Trajectory road={road} today={today} mark={road.marks.indexOf(shown)} onMark={setMark} />
      <ol aria-label="Milestones" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" data-no-pull>
        {road.marks.map((m, i) => (
          <li key={m.kg} className="flex-none">
            <button type="button" aria-pressed={m === shown} onClick={() => setMark(i)} className={`min-h-11 rounded-full border px-3 text-sm font-bold tabular-nums ${m === shown ? 'border-volt bg-volt text-on-volt' : m.reached ? 'border-volt text-volt' : 'border-line text-muted'}`}>
              {m.reached ? '✓ ' : m.final ? '★ ' : ''}{m.kg} kg
            </button>
          </li>
        ))}
      </ol>
      <div className="rounded-2xl bg-raised p-3 text-sm" role="status">
        {shown.reached
          ? <p><strong>{shown.kg} kg reached.</strong> That step is yours.</p>
          : <p><strong>{shown.kg} kg</strong> in about <strong>{diffDays(shown.date!, today)} days</strong>, around {fmtDate(shown.date!, { day: 'numeric', month: 'long' })}. {to(shown.kg)} kg to go.</p>}
      </div>
      {road.losing && road.status !== 'there' && (
        <div>
          <p className="mb-1 text-sm font-bold">Modify progress pace</p>
          <Segmented label="Weekly pace" options={PACES.map((v) => ({ value: v, label: PACE_NAMES[v] }))} value={(pace ?? p.pace) as (typeof PACES)[number]} onChange={(v) => setPace(v === p.pace ? undefined : v)} />
          <p className="mt-1 text-xs text-muted">{road.perWeek.toFixed(2)} kg a week, reaching your target about {fmtDate(road.eta)}.{road.actualPerWeek != null && ` Your last four weeks: ${road.actualPerWeek > 0 ? road.actualPerWeek.toFixed(2) : '0'} kg a week.`}</p>
          {pace != null && <Button variant="primary" className="mt-2 w-full" onClick={() => { void patchState({ profile: { ...p, pace } }); setPace(undefined); }}>Use this pace</Button>}
        </div>
      )}
      {road.lost > 0 && active.length > 0 && <p className="text-sm text-warn">▲ Healing: {active.map((i) => areaLabel(i.area).toLowerCase()).join(', ')}. Dates allow about {road.lost} extra day{road.lost === 1 ? '' : 's'}.</p>}
      <Week />
      <Events />
      <Button variant="primary" className="w-full" onClick={() => askLeonidas(question)}>Ask {coachName()} how to get there</Button>
      <p className="text-xs text-muted">Weight is judged on your seven-day average. Dates are estimates; real progress is rarely a straight line.</p>
    </>
  );
}

export default function Journey() {
  const { state } = useApp();
  const [pace, setPace] = useState<number>();
  const { road } = useGoals(pace);
  return (
    <Card title="Your journey" info="milestones">
      <div className="space-y-4">
        {road ? <TargetRoad road={road} pace={pace} setPace={setPace} /> : (
          <>
            <p className="text-sm">{!state.profile ? 'Set a goal and your road to it appears here.' : hasTarget(state.profile) ? 'Your road appears once there is a weight to start from.' : 'Your goal is built on turning up, week after week. Here is where you stand.'}</p>
            {state.profile && <Week />}
            <Events />
            <Button variant="primary" className="w-full" onClick={() => askLeonidas('What should I focus on to move towards my goal?')}>Ask {coachName()} what to focus on</Button>
          </>
        )}
      </div>
    </Card>
  );
}
