import Icon from './Icons';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export type DayKind = 'lift' | 'cardio' | 'rest';
const LOOK = {
  lift: { icon: 'training', name: 'Weights' },
  cardio: { icon: 'steps', name: 'Cardio' },
  rest: { icon: 'recover', name: 'Rest and recovery' },
} as const;

/** Seven switches, one a day. The key underneath says what each picture means. */
export default function TrainingWeek({ week, onToggle }: { week: DayKind[]; onToggle: (day: number) => void }) {
  return (
    <>
      <div role="group" aria-label="Your training days" className="grid grid-cols-7 gap-1.5">
        {week.map((kind, i) => (
          <button key={DAYS[i]} type="button" aria-pressed={kind !== 'rest'} aria-label={`${DAYS[i]}: ${LOOK[kind].name}`} onClick={() => onToggle(i)}
            className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border ${kind === 'rest' ? 'border-line bg-raised text-muted' : 'border-train bg-train/15 text-train'}`}>
            <span aria-hidden className="text-xs font-bold text-ink">{DAYS[i].slice(0, 3)}</span>
            <Icon name={LOOK[kind].icon} className="h-6 w-6" />
          </button>
        ))}
      </div>
      <ul aria-label="Key" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {Object.values(LOOK).map((l) => <li key={l.name} className="flex items-center gap-1.5"><Icon name={l.icon} className="h-4 w-4" />{l.name}</li>)}
      </ul>
    </>
  );
}
