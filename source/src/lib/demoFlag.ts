import type { Pattern } from '../engine/sample';

export const DEMO_KEY = 'athlete-os:demo';

/** Which made-up person is being shown, or null when these are your own records. */
export function demoPattern(): Pattern | null {
  if (typeof localStorage === 'undefined') return null;
  const v = localStorage.getItem(DEMO_KEY);
  return v === 'onTrack' || v === 'offPlan' ? v : null;
}
