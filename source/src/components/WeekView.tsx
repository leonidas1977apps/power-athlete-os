import { useState } from 'react';
import { useApp } from '../data';
import { hidesNumbers } from '../engine/targets';
import { span } from './Pager';
import Pips, { weeksBack } from './Pips';
import { useSwipe } from '../lib/swipe';
import { useSlide } from '../lib/motion';
import { workoutTotals } from '../engine/workout';
import { weekSummary } from '../engine/week';
import { addDays, fmtDate } from '../engine/dates';
import { Card } from './ui';
import { useGoal } from './GoalMeter';

const kcal = (n: number) => n.toLocaleString('en-GB');

export default function WeekView() {
  const { daily, scans, today, state } = useApp();
  const figures = !hidesNumbers(state.profile);
  const [back, setBack] = useState(0);
  const w = weekSummary(daily, scans, addDays(today, -7 * back));
  const range = span(w.days[0].date, w.days[6].date);
  const count = weeksBack(today, [...daily.map((d) => d.date), ...scans.map((s) => s.date)].sort()[0]);
  const swipe = useSwipe(() => setBack((b) => Math.min(count - 1, b + 1)), () => setBack((b) => Math.max(0, b - 1)));
  const slide = useSlide(-back);
  const target = useGoal(today)?.t.kcal;
  const top = Math.max(target ?? 0, ...w.days.map((d) => d.kcal), 1);
  const rows = [['Protein', 'protein'], ['Carbs', 'carbs'], ['of which sugars', 'sugar'], ['Fat', 'fat'], ['of which saturated', 'satFat'], ['Fibre', 'fibre'], ['Salt', 'salt']] as const;
  const lifted = workoutTotals(w.days.flatMap((d) => d.log?.workout ?? []));
  const { sessions, days: trainingDays } = w.trained;
  const rated = (['L', 'M', 'H'] as const).filter((i) => w.intensity[i]).map((i) => `${w.intensity[i]} ${{ L: 'low', M: 'medium', H: 'high' }[i]}`).join(', ');

  return (
    <div {...swipe} className="touch-pan-y">
      {count > 1 && (
        <div className="mb-2 text-center">
          <p aria-live="polite" className="text-sm font-bold">{back ? range : 'Last 7 days'}</p>
          <Pips count={count} at={count - 1 - back} onPick={(i) => setBack(count - 1 - i)} name={(i) => (i === count - 1 ? 'Last 7 days' : span(addDays(today, -6 - 7 * (count - 1 - i)), addDays(today, -7 * (count - 1 - i))))} />
          <p className="text-xs text-muted">Swipe sideways to change week</p>
        </div>
      )}
      <div ref={slide} className="space-y-4">
      {figures && <Card title={back ? `Food, ${range}` : "This week's food"} info="week">
        <p><span className="text-5xl font-black tracking-tight tabular-nums">{kcal(w.total.kcal)}</span> <span className="text-sm text-muted">kcal over 7 days</span></p>
        <p className="text-sm text-muted">{w.foodDays ? `About ${kcal(w.average.kcal)} a day, across the ${w.foodDays} day${w.foodDays === 1 ? '' : 's'} you logged food.` : 'No food logged in these seven days.'}{target ? ` Daily target ${kcal(target)}.` : ''}</p>
        <ul className="mt-3 space-y-1.5">
          {w.days.map((d) => (
            <li key={d.date} className="flex items-center gap-2 text-xs">
              <span className="w-12 flex-none font-semibold">{d.date === today ? 'Today' : fmtDate(d.date, { weekday: 'short' })}</span>
              <span aria-hidden className="relative h-3 flex-1 rounded-full bg-raised">
                <span className="absolute inset-y-0 left-0 rounded-full bg-volt" style={{ width: `${(d.kcal / top) * 100}%` }} />
                {target && <span className="absolute -inset-y-0.5 w-0.5 bg-ink/70" style={{ left: `calc(${(target / top) * 100}% - 2px)` }} />}
              </span>
              <span className="w-16 flex-none text-right tabular-nums">{d.items ? kcal(d.kcal) : '–'}</span>
            </li>
          ))}
        </ul>
        {target && w.foodDays > 0 && <p className="mt-2 text-xs text-muted">The upright mark is your daily target.</p>}
        <table className="mt-3 w-full border-t border-line text-sm tabular-nums">
          <thead><tr className="text-xs text-muted"><th className="pt-2 text-left font-semibold">Grams</th><th className="pt-2 text-right font-semibold">Week</th><th className="pt-2 text-right font-semibold">Daily average</th></tr></thead>
          <tbody>{rows.map(([label, k]) => <tr key={k}><th scope="row" className="py-0.5 text-left font-normal">{label}</th><td className="text-right">{w.total[k]}</td><td className="text-right">{w.average[k]}</td></tr>)}</tbody>
        </table>
      </Card>}

      <Card title={figures ? 'Training, sleep and weight' : 'Training and sleep'}>
        <p className="mb-2 text-xs text-muted">{back ? range : 'Last 7 days'}. Trends shows longer.</p>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2"><dt>Training sessions</dt><dd className="text-right font-bold">{sessions}{sessions > 0 && <span className="font-normal text-muted"> on {trainingDays} day{trainingDays === 1 ? '' : 's'}</span>}</dd></div>
          {rated && <div className="flex justify-between gap-2"><dt>Days rated</dt><dd className="text-right font-bold">{rated}</dd></div>}
          {(lifted.sets > 0 || lifted.minutes > 0) && <div className="flex justify-between gap-2"><dt>Tracked</dt><dd className="text-right font-bold">{[lifted.sets && `${lifted.sets} sets`, lifted.volumeKg && `${lifted.volumeKg.toLocaleString('en-GB')} kg lifted`, lifted.minutes && `${lifted.minutes} min`, lifted.distanceKm && `${lifted.distanceKm} km`, target && lifted.kcal && `${kcal(lifted.kcal)} kcal burned`].filter(Boolean).join(' · ')}</dd></div>}
          <div className="flex justify-between gap-2"><dt>Average sleep</dt><dd className="font-bold">{w.sleepMin == null ? 'Not logged' : `${Math.floor(w.sleepMin / 60)} h ${w.sleepMin % 60} min`}</dd></div>
          <div className="flex justify-between gap-2"><dt>Average mood</dt><dd className="font-bold">{w.mood == null ? 'Not logged' : `${w.mood} out of 5`}</dd></div>
          {figures && <div className="flex justify-between gap-2"><dt>Weight change</dt><dd className="font-bold">{w.weight ? `${w.weight.change > 0 ? '+' : ''}${w.weight.change} kg` : 'Needs two weigh-ins'}</dd></div>}
        </dl>
      </Card>

      <Card title="Everything logged">
        {w.days.every((d) => !d.items) && <p className="text-sm text-muted">Nothing yet.</p>}
        {[...w.days].reverse().filter((d) => d.items).map((d) => (
          <details key={d.date} className="border-b border-line text-sm last:border-0">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold"><span>{fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'short' })}</span><span className="text-muted tabular-nums">{figures ? `${kcal(d.kcal)} kcal` : ''}</span></summary>
            <ul className="pb-2">{d.log!.foods!.map((f) => <li key={f.id} className="flex justify-between gap-2 py-0.5"><span>{f.name}</span><span className="text-muted tabular-nums">{!figures || f.kcal == null ? '' : Math.round(f.kcal)}</span></li>)}</ul>
          </details>
        ))}
      </Card>
      </div>
    </div>
  );
}
