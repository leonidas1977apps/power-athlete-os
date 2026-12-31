// The short card on Today: the countdown and the latest badges, with the rest a tap away under Log.
import { latest, nextTier } from '../../engine/badges';
import { guard } from '../../engine/targets';
import { useApp } from '../../data';
import { Card } from '../ui';
import BadgeArt from './BadgeArt';
import { face } from './Badges';
import { useGoals } from './useGoals';

/** Tells Log to open on its goals view. */
export const GOALS_VIEW = 'athlete-os:show-goals';
export function showGoals() {
  sessionStorage.setItem(GOALS_VIEW, '1');
  location.hash = '#log';
}

export default function GoalsGlance() {
  const { road, list } = useGoals();
  const { state } = useApp();
  const hidden = !!state.profile && guard(state.profile).hideNumbers;
  const shown = list.filter((c) => !(hidden && (c.key === 'weight' || c.key === 'weighIns')));
  const recent = shown.flatMap((c) => { const t = latest(c); return t ? [{ c, t }] : []; }).sort((a, b) => b.t.earned!.localeCompare(a.t.earned!)).slice(0, 4);
  // The closest one still to earn.
  const next = shown.flatMap((c) => { const t = c.key === 'weight' ? undefined : nextTier(c); return t && c.current > 0 ? [{ c, t, share: c.current / t.goal }] : []; }).sort((a, b) => b.share - a.share)[0];
  const flag = road?.marks.find((m) => !m.reached);
  return (
    <Card title="Goals and badges" right={<button type="button" onClick={showGoals} className="-my-3 min-h-11 text-xs font-semibold text-muted">See all ›</button>}>
      {road && !hidden && (
        <p className="mb-3"><span className="text-4xl font-bold tracking-tight tabular-nums">{road.status === 'there' ? '✓' : road.daysLeft}</span> <span className="text-sm text-muted">{road.status === 'there' ? 'target reached' : `days to ${road.targetKg} kg${flag && !flag.final ? ` · next flag ${flag.kg} kg` : ''}`}</span></p>
      )}
      <button type="button" onClick={showGoals} aria-label="See your goals and badges" className="flex min-h-16 w-full items-center gap-2 text-left">
        {recent.length ? recent.map(({ c, t }) => <BadgeArt key={c.key} kind={c.key} figure={face(c, t.goal)} earned className="h-16 w-16" />)
          : <span className="text-sm text-muted">Your first badge is one entry away.</span>}
      </button>
      {next && <p className="mt-2 text-sm">Closest next: <strong>{next.t.label}</strong> <span className="text-muted">({next.c.current} of {next.t.goal} {next.c.unit})</span></p>}
    </Card>
  );
}
