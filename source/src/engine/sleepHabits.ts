// What someone says about their nights, and the general public-health advice that goes with it.
// From NHS pages on sleep and on getting up to pass urine at night. General guidance, not a diagnosis.
export interface SleepHabits {
  /** How long it usually takes to fall asleep. */
  latency?: 'quick' | 'some' | 'long';
  /** Times a night they get up for the toilet: none, once, twice, three or more. */
  wakes?: 0 | 1 | 2 | 3;
  /** Getting back to sleep afterwards. */
  back?: 'easily' | 'slowly' | 'rarely';
}

export const LATENCY = [{ value: 'quick', label: 'Under 15 min' }, { value: 'some', label: '15 to 30' }, { value: 'long', label: 'Over 30' }] as const;
export const WAKES = [{ value: 0, label: 'None' }, { value: 1, label: 'Once' }, { value: 2, label: 'Twice' }, { value: 3, label: '3 or more' }] as const;
export const BACK = [{ value: 'easily', label: 'Easily' }, { value: 'slowly', label: 'Slowly' }, { value: 'rarely', label: 'Often not' }] as const;

/** Minutes before bed each reminder starts out at. Both can be changed. */
export const SCREENS_BEFORE = 60;
export const DRINKS_BEFORE = 120;

export const slowToSleep = (s?: SleepHabits) => s?.latency === 'some' || s?.latency === 'long';
export const wakesAtNight = (s?: SleepHabits) => !!s?.wakes;

export function sleepAdvice(s?: SleepHabits): string[] {
  if (!s) return [];
  const out: string[] = [];
  if (slowToSleep(s)) out.push('Put phones and screens away before bed; an hour is a good place to start.');
  if (slowToSleep(s) || wakesAtNight(s)) out.push('No caffeine or alcohol in the six hours before bed.');
  if (wakesAtNight(s)) out.push('Have your last drink about two hours before bed, and still drink enough earlier in the day, unless a clinician has told you otherwise.');
  if ((s.wakes ?? 0) >= 2) out.push('Getting up twice or more a night is worth raising with your GP, as there can be a medical cause.');
  if (s.latency === 'long' || s.back === 'rarely') out.push('If poor sleep has gone on for months or affects your days, speak to your GP.');
  return out;
}
