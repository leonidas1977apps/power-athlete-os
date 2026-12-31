import { useApp } from '../data';
import { buildSchedule } from '../engine/targets';
import Icon from './Icons';
import type { Profile } from '../types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The week that setup would plan, so nobody has to guess what ticking the box does. */
export default function TrainingWeek({ profile, faded }: { profile: Profile; faded?: boolean }) {
  const { protocol } = useApp();
  const week = buildSchedule(profile, 'open').slice(0, 7).map((slot) => {
    const kind = protocol.sessions[slot.session]?.kind ?? 'rest';
    return kind === 'rest' ? 'Rest' : kind === 'lift' ? 'Weights' : 'Cardio';
  });
  return (
    <ol aria-label="The week that would be planned" className={`grid grid-cols-7 gap-1 text-center ${faded ? 'opacity-70' : ''}`}>
      {week.map((label, i) => (
        <li key={DAYS[i]} className={`flex flex-col items-center gap-1 rounded-xl py-2 ${label === 'Rest' ? 'bg-raised text-muted' : 'bg-train/15 text-train'}`}>
          <span className="text-xs font-bold text-ink">{DAYS[i]}</span>
          <Icon name={label === 'Rest' ? 'sleep' : label === 'Weights' ? 'training' : 'steps'} className="h-5 w-5" />
          <span className="text-[0.625rem] font-semibold">{label}</span>
        </li>
      ))}
    </ol>
  );
}
