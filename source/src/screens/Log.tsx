import Water from '../components/Water';
import { useState } from 'react';
import { useApp } from '../data';
import { Field, Segmented } from '../components/ui';
import FoodDiary from '../components/FoodDiary';
import { Morning, SessionForm } from '../components/LogForms';
import WeekView from '../components/WeekView';
import { EventPlanner, InjuryLog } from '../components/Journal';
import Wellbeing from '../components/Wellbeing';
import WorkoutTracker from '../components/WorkoutTracker';
import Photos from '../components/Photos';
import { addDays, fmtDate } from '../engine/dates';
import type { Device } from '../types';

export default function Log() {
  const { today, daily } = useApp();
  const [picked, setPicked] = useState<string | null>(null);
  const [week, setWeek] = useState(false);
  const [device, setDevice] = useState<Device>('Hume');
  // Following "today" unless another day was picked, so simulated days and midnight carry over.
  const date = picked ?? today;
  const hasLog = daily.some((d) => d.date === date);
  const choose = (v: string) => { setWeek(v === 'week'); if (v !== 'week') setPicked(v === today ? null : v); };
  return (
    <>
      <header>
        <h1 className="text-2xl font-black">Log</h1>
        <p className="text-sm text-muted">Food, weight and training.</p>
      </header>
      <div data-tour="range" className="sticky top-[var(--header-h)] z-30 -mx-4 bg-bg px-4 py-2">
        <Segmented label="Time range" options={[{ value: today, label: 'Today' }, { value: addDays(today, -1), label: 'Yesterday' }, { value: 'week', label: 'Week' }]} value={week ? 'week' : date} onChange={choose} />
      </div>
      {week ? <WeekView /> : (
        <>
          <Field label={`Entry date${date === today ? ' (today)' : ''}`}>
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && choose(e.target.value)} />
          </Field>
          {!hasLog && date !== today && <p className="text-sm text-muted">No entry yet for {fmtDate(date)}.</p>}
          <FoodDiary key={`food-${date}`} date={date} />
          <WorkoutTracker key={`work-${date}`} date={date} />
          <Morning key={`scan-${date}`} date={date} device={device} onDevice={setDevice} />
          <Water date={date} />
          <SessionForm key={`session-${date}`} date={date} />
          <Wellbeing key={`mood-${date}`} date={date} />
          <InjuryLog />
          <EventPlanner />
          <Photos date={date} />
        </>
      )}
    </>
  );
}
