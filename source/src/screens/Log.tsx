import Water from '../components/Water';
import { useEffect, useState } from 'react';
import Journey from '../components/goals/Journey';
import Badges from '../components/goals/Badges';
import { GOALS_VIEW } from '../components/goals/GoalsGlance';
import { useApp } from '../data';
import { Card, Field, Segmented } from '../components/ui';
import Supplements from '../components/Supplements';
import FastingCard from '../components/Fasting';
import { SorePicker } from '../components/Rehab';
import { dayPlan } from '../engine/plan';
import { readiness } from '../engine/readiness';
import FoodDiary from '../components/FoodDiary';
import { Morning, SessionForm } from '../components/LogForms';
import WeekView from '../components/WeekView';
import { EventPlanner, InjuryLog } from '../components/Journal';
import Wellbeing from '../components/Wellbeing';
import WorkoutTracker from '../components/WorkoutTracker';
import Photos from '../components/Photos';
import { addDays, diffDays, fmtDate } from '../engine/dates';
import { useSlide } from '../lib/motion';
import { entered } from '../engine/entered';
import type { Device } from '../types';

/** Only on days with a fasting pattern, or while a fast is running. */
function Fast() {
  const { state, protocol, daily, today, genetics } = useApp();
  const plan = dayPlan(today, { state, protocol, today, level: readiness(daily, today, protocol).level, genetics });
  return plan.nutrition === 'open' && !state.activeFast ? null : <FastingCard plan={plan} controls />;
}

export default function Log() {
  const { today, daily } = useApp();
  const [picked, setPicked] = useState<string | null>(null);
  const [week, setWeek] = useState(false);
  // Arriving from the goals card on Today opens straight on goals.
  const [goals, setGoals] = useState(() => sessionStorage.getItem(GOALS_VIEW) === '1');
  useEffect(() => { sessionStorage.removeItem(GOALS_VIEW); }, []);
  const [device, setDevice] = useState<Device>('Hume');
  // Following "today" unless another day was picked, so simulated days and midnight carry over.
  const date = picked ?? today;
  const hasLog = daily.some((d) => d.date === date && entered(d));
  // Today, Yesterday and Week sit left to right, so the page slides the same way.
  const slide = useSlide(goals ? 2_000_000 : week ? 1_000_000 : diffDays(today, date));
  const choose = (v: string) => {
    setWeek(v === 'week');
    setGoals(v === 'goals');
    if (v !== 'week' && v !== 'goals') setPicked(v === today ? null : v);
  };
  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Log</h1>
        <p className="text-sm text-muted">Everything you record goes here.</p>
      </header>
      <div data-tour="range" className="sticky top-[var(--header-h)] z-30 -mx-4 bg-bg px-4 py-2">
        <Segmented label="Time range" options={[{ value: today, label: 'Today' }, { value: addDays(today, -1), label: 'Yesterday' }, { value: 'week', label: 'Week' }, { value: 'goals', label: 'Goals' }]} value={goals ? 'goals' : week ? 'week' : date} onChange={choose} />
      </div>
      <div ref={slide} className="space-y-4">
      {goals ? <><Journey /><Badges /></> : week ? <WeekView /> : (
        <>
          <Field label={`Entry date${date === today ? ' (today)' : ''}`}>
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && choose(e.target.value)} />
          </Field>
          {!hasLog && date !== today && <p className="text-sm text-muted">No entry yet for {fmtDate(date)}.</p>}
          <div data-find="food"><FoodDiary key={`food-${date}`} date={date} /></div>
          <Water date={date} />
          <WorkoutTracker date={date} onDate={choose} />
          <Morning key={`scan-${date}`} date={date} device={device} onDevice={setDevice} />
          <SessionForm key={`session-${date}`} date={date} />
          <Supplements key={`supps-${date}`} date={date} />
          {date === today && <Fast />}
          <Wellbeing key={`mood-${date}`} date={date} />
          <Card title="Sore joints" info="training"><SorePicker /></Card>
          <InjuryLog />
          <EventPlanner />
          <div data-find="photos"><Photos date={date} /></div>
        </>
      )}
      </div>
    </>
  );
}
