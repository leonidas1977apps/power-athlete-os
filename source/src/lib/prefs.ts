// Small choices kept in this browser only. All share one prefix, so "erase everything" can find them.
const PREFIX = 'athlete-os:';
const read = (k: string) => localStorage.getItem(PREFIX + k);
const write = (k: string, v: string | null) => (v == null ? localStorage.removeItem(PREFIX + k) : localStorage.setItem(PREFIX + k, v));

export type GuideName = 'maya' | 'theo';

export const prefs = {
  guide: (): GuideName => (read('guide') === 'theo' ? 'theo' : 'maya'),
  setGuide: (g: GuideName) => write('guide', g),
  sound: () => read('sound') !== 'off',
  setSound: (on: boolean) => write('sound', on ? null : 'off'),
  introSeen: () => read('intro-seen') === '1',
  setIntroSeen: () => write('intro-seen', '1'),
  tourDue: () => read('tour') === 'due',
  setTourDue: (due: boolean) => write('tour', due ? 'due' : null),
  dayOffset: () => Number(read('day-offset')) || 0,
  setDayOffset: (n: number) => { write('day-offset', n ? String(n) : null); dispatchEvent(new Event('athlete-os:day')); },
  tipSeen: () => read('tip-seen'),
  setTipSeen: (date: string) => write('tip-seen', date),
  /** Removes only this app's entries: other apps on the same web address are left alone. */
  clear: () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)),
};
