import { useApp } from '../data';
import { fmtDate } from '../engine/dates';
import { activeInjuries, areaLabel, injuryDays, milestones } from '../engine/journal';
import { guard } from '../engine/targets';
import { movingAverage } from '../engine/trends';
import { Card } from './ui';

export default function Milestones() {
  const { state, scans, today } = useApp();
  const p = state.profile;
  if (!p?.targetKg || (p.goal !== 'lose' && p.goal !== 'muscle') || guard(p).noDeficit) return null;
  const weights = scans.filter((s) => s.device === 'Hume' && s.weightKg != null).map((s) => ({ date: s.date, value: s.weightKg! }));
  const now = movingAverage(weights, today) ?? p.weightKg;
  const perWeek = ((p.goal === 'lose' ? p.pace : 0.25) / 100) * now;
  const serious = (state.injuries ?? []).filter((i) => i.severity !== 'niggle');
  // Half of each day spent healing is added back: progress slows, it does not stop.
  const lost = Math.round(activeInjuries(serious, today).reduce((n, i) => n + injuryDays(i, today), 0) / 2);
  const list = milestones(p.weightKg, p.targetKg, now, perWeek, today, lost);
  if (!list.length) return null;
  const active = activeInjuries(state.injuries, today);
  return (
    <Card title="Milestones" info="milestones">
      <ol className="space-y-2">
        {list.map((m) => (
          <li key={m.kg} className="flex items-center gap-3 text-sm">
            <span aria-hidden className={`flex h-7 w-7 flex-none items-center justify-center rounded-full border-2 text-xs ${m.reached ? 'border-good bg-good text-white' : 'border-line'}`}>{m.reached ? '✓' : m.final ? '★' : ''}</span>
            <span className="flex-1 font-semibold">{m.final ? `Goal: ${m.kg} kg` : `${m.kg} kg`}</span>
            <span className="text-muted">{m.reached ? 'Reached' : `about ${fmtDate(m.date!, { month: 'short', year: 'numeric', day: 'numeric' })}`}</span>
          </li>
        ))}
      </ol>
      {active.length > 0 && <p className="mt-3 text-sm text-warn">▲ Healing: {active.map((i) => areaLabel(i.area).toLowerCase()).join(', ')}.{lost > 0 && ` Dates are pushed back about ${lost} day${lost === 1 ? '' : 's'} to allow for it.`}</p>}
      <p className="mt-2 text-xs text-muted">Estimates at your planned pace. Real progress is rarely a straight line.</p>
    </Card>
  );
}
