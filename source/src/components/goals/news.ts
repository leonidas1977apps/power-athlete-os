// Which badges have been earned since the Badges tab was last looked at.
import { useSyncExternalStore } from 'react';
import { prefs } from '../../lib/prefs';
import { useGoals } from './useGoals';

const CHANGED = 'athlete-os:badges';
const watch = (f: () => void) => { addEventListener(CHANGED, f); return () => removeEventListener(CHANGED, f); };
const read = () => prefs.badgesSeen();

export function markSeen(keys: string[]) {
  const next = JSON.stringify(keys);
  if (next === read()) return;
  prefs.setBadgesSeen(next);
  dispatchEvent(new Event(CHANGED));
}

export function useNews() {
  const { shown } = useGoals();
  const earned = shown.flatMap((c) => c.tiers.filter((t) => t.earned).map((t) => `${c.key}:${t.goal}`));
  const stored = useSyncExternalStore(watch, read);
  let seen: string[] | null = null;
  try { seen = stored ? JSON.parse(stored) : null; } catch { /* start afresh */ }
  return { earned, fresh: seen ? earned.filter((k) => !seen.includes(k)) : [], first: !seen };
}
