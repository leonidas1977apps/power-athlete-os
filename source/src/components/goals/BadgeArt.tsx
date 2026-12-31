import { useId } from 'react';
import type { BadgeKey } from '../../engine/badges';
import { PATHS, type IconName } from '../Icons';

export const BADGE_LOOK: Record<BadgeKey, { icon: IconName; colour: string }> = {
  streak: { icon: 'burn', colour: 'var(--color-food)' },
  workouts: { icon: 'training', colour: 'var(--color-train)' },
  month: { icon: 'calendar', colour: 'var(--color-body)' },
  water: { icon: 'water', colour: 'var(--color-water)' },
  food: { icon: 'food', colour: 'var(--color-food)' },
  steps: { icon: 'steps', colour: 'var(--color-accent2)' },
  sleep: { icon: 'sleep', colour: 'var(--color-body)' },
  weighIns: { icon: 'weight', colour: 'var(--color-water)' },
  weight: { icon: 'flag', colour: 'var(--color-volt)' },
};

export const SHIELD = 'M50 4 90 20v32c0 22-17 36-40 44C27 88 10 74 10 52V20z';

/** A shield with the category's picture and the figure it stands for. Unearned ones are a grey outline. */
export default function BadgeArt({ kind, figure, earned, className = 'h-24 w-24' }: { kind: BadgeKey; figure: string; earned: boolean; className?: string }) {
  const id = useId();
  const { icon, colour } = BADGE_LOOK[kind];
  const tone = earned ? colour : 'var(--color-muted)';
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`flex-none ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: tone, stopOpacity: earned ? 0.55 : 0.12 }} />
          <stop offset="1" style={{ stopColor: tone, stopOpacity: earned ? 0.12 : 0.04 }} />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill={`url(#${id})`} stroke={tone} strokeWidth="3" strokeLinejoin="round" opacity={earned ? 1 : 0.55} />
      {earned && <path d="M50 12 83 25v27c0 17-13 29-33 36" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2.5" strokeLinecap="round" />}
      <g transform="translate(29 16) scale(1.75)" fill="none" stroke={tone} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity={earned ? 1 : 0.7}><path d={PATHS[icon]} /></g>
      <rect x="27" y="64" width="46" height="20" rx="10" style={{ fill: 'var(--color-surface)' }} stroke={tone} strokeWidth="2" />
      <text x="50" y="78.500" textAnchor="middle" fontSize="13" fontWeight="800" style={{ fill: earned ? 'var(--color-ink)' : 'var(--color-muted)' }}>{figure}</text>
    </svg>
  );
}
