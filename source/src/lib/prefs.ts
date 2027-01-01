import { demoPattern } from './demoFlag';

// Small choices kept in this browser only. All share one prefix, so "erase everything" can find them.
const PREFIX = 'athlete-os:';
const read = (k: string) => localStorage.getItem(PREFIX + k);
const write = (k: string, v: string | null) => (v == null ? localStorage.removeItem(PREFIX + k) : localStorage.setItem(PREFIX + k, v));

export type GuideName = 'maya' | 'theo';
/** Which kind of coach: the drawn buddies, or the AI ones. Empty until chosen, which behaves as Classic. */
export type Journey = 'classic' | 'enhanced';

export const prefs = {
  journey: (): Journey | '' => (read('journey') as Journey | null) ?? '',
  setJourney: (j: Journey) => write('journey', j),
  aiCoach: () => read('ai-coach') ?? '',
  setAiCoach: (id: string) => write('ai-coach', id),
  /** Your own picture in Enhanced: a small photo as a data address, or 'female' or 'male' for a silhouette. */
  me: () => read('me') ?? '',
  setMe: (me: string) => write('me', me || null),
  guide: (): GuideName => (read('guide') === 'theo' ? 'theo' : 'maya'),
  setGuide: (g: GuideName) => write('guide', g),
  /** The buddy's skin shade as a hex colour; empty until one is picked. */
  skin: () => read('skin') ?? '',
  setSkin: (hex: string) => write('skin', hex),
  sound: () => read('sound') !== 'off',
  setSound: (on: boolean) => write('sound', on ? null : 'off'),
  /** Confirmation notes, separate from the intro music and off until asked for. */
  chimes: () => read('chimes') === 'on',
  setChimes: (on: boolean) => write('chimes', on ? 'on' : null),
  buzz: () => read('buzz') !== 'off',
  setBuzz: (on: boolean) => write('buzz', on ? null : 'off'),
  party: () => read('party') !== 'off',
  setParty: (on: boolean) => write('party', on ? null : 'off'),
  /** Moments already marked, so none is praised twice. */
  celebrated: (): string[] => JSON.parse(read('celebrated') || '[]'),
  setCelebrated: (keys: string[]) => write('celebrated', JSON.stringify(keys)),
  /** The last version whose changes were shown, such as "0.27.0". */
  /** How many cut-short notes had been acknowledged. The notice returns only if there are more. */
  cutSeen: () => Number(read('cut-notes-seen') ?? 0),
  setCutSeen: (n: number) => write('cut-notes-seen', String(n)),
  seenVersion: () => read('seen-version') ?? '',
  setSeenVersion: (v: string) => write('seen-version', v),
  introSeen: () => read('intro-seen') === '1',
  setIntroSeen: () => write('intro-seen', '1'),
  tourDue: () => read('tour') === 'due',
  setTourDue: (due: boolean) => write('tour', due ? 'due' : null),
  dayOffset: () => Number(read('day-offset')) || 0,
  setDayOffset: (n: number) => { write('day-offset', n ? String(n) : null); dispatchEvent(new Event('athlete-os:day')); },
  /** The day the meal order was acknowledged. */
  mealSeen: () => read('meal-seen'),
  setMealSeen: (date: string) => write('meal-seen', date),
  /** How many times the app has been opened, counted once a sitting. */
  opens: () => Number(read('opens')) || 0,
  countOpen: () => {
    if (sessionStorage.getItem(PREFIX + 'counted')) return;
    sessionStorage.setItem(PREFIX + 'counted', '1');
    write('opens', String((Number(read('opens')) || 0) + 1));
  },
  checklistDismissed: (): number | null => (read('checklist-dismissed') == null ? null : Number(read('checklist-dismissed'))),
  dismissChecklist: (opens: number) => write('checklist-dismissed', String(opens)),
  /** Set once anything has come in from Google Health. */
  synced: () => read('synced') === '1',
  setSynced: () => { write('synced', '1'); write('synced-at', String(Date.now())); },
  syncedAt: () => Number(read('synced-at')) || 0,
  tipSeen: () => read('tip-seen'),
  setTipSeen: (date: string) => write('tip-seen', date),
  /** Rings and tiles on Today in place of bars. */
  simple: () => read('simple') === '1',
  setSimple: (on: boolean) => write('simple', on ? '1' : null),
  /** The AI company the coach may send to, once that has been agreed. */
  coachAgreed: () => read('coach-agreed') ?? '',
  setCoachAgreed: (company: string) => write('coach-agreed', company),
  badgesSeen: () => read(`badges-seen:${demoPattern() ? 'demo' : 'own'}`) ?? '',
  setBadgesSeen: (json: string) => write(`badges-seen:${demoPattern() ? 'demo' : 'own'}`, json),
  chat: () => read(`chat:${demoPattern() ? 'demo' : 'own'}`),
  setChat: (json: string | null) => write(`chat:${demoPattern() ? 'demo' : 'own'}`, json),
  moreOpen: () => read('more-open') === '1',
  setMoreOpen: (open: boolean) => write('more-open', open ? '1' : null),
  streakOpen: () => read('streak-open') === '1',
  setStreakOpen: (open: boolean) => write('streak-open', open ? '1' : null),
  waterGoal: () => Number(read('water-goal')) || 0,
  setWaterGoal: (ml: number) => write('water-goal', String(ml)),
  /** Per install, so each new device is asked for itself. Updates keep it. */
  remindersAsked: () => read('reminders-asked') === '1',
  setRemindersAsked: () => write('reminders-asked', '1'),
  lockAsked: () => read('lock-asked') === '1',
  setLockAsked: () => write('lock-asked', '1'),
  reportSeen: () => read('report-seen'),
  setReportSeen: (week: string) => write('report-seen', week),
  autoReport: () => read('auto-report') === '1',
  setAutoReport: (on: boolean) => write('auto-report', on ? '1' : null),
  report: (key: string) => read(`report:${demoPattern() ? 'demo:' : ''}${key}`),
  setReport: (key: string, json: string) => write(`report:${demoPattern() ? 'demo:' : ''}${key}`, json),
  clearReports: () => Object.keys(localStorage).filter((k) => k.startsWith(`${PREFIX}report:`)).forEach((k) => localStorage.removeItem(k)),
  /** Removes only this app's entries: other apps on the same web address are left alone. */
  clear: () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)),
};
