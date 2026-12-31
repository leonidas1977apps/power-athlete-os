// When to nudge, and the same times as a calendar file for reminders while the app is closed.
export type Kind = 'water' | 'meals' | 'supplements' | 'sleep' | 'screens' | 'drinks' | 'fasting';
export interface ReminderSettings {
  water: { on: boolean; from: string; to: string; every: number };
  meals: { on: boolean; times: string[] };
  supplements: { on: boolean; times: string[] };
  sleep: { on: boolean; times: string[] };
  screens: { on: boolean; times: string[] };
  /** The last drink of the evening. Water reminders stop from this time. */
  drinks: { on: boolean; times: string[] };
  /** Times come from the eating schedule, so there are none to keep here. */
  fasting: { on: boolean };
}
export interface Reminder { id: string; kind: Kind; time: string; title: string; body: string }

export const DEFAULTS: ReminderSettings = {
  water: { on: false, from: '08:00', to: '20:00', every: 2 },
  meals: { on: false, times: ['08:00', '13:00', '19:00'] },
  supplements: { on: false, times: ['08:00', '21:00'] },
  sleep: { on: false, times: ['22:00'] },
  screens: { on: false, times: ['22:00'] },
  drinks: { on: false, times: ['21:00'] },
  fasting: { on: false },
};

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Wording stays general: a notification can be read on a locked screen.
const TEXT: Record<Kind, [string, string]> = {
  water: ['Time for some water', 'A glass now keeps you on track.'],
  meals: ['Time to eat', 'Log it while it is fresh in your mind.'],
  supplements: ['Supplements', 'Check today\'s list and tick them off.'],
  sleep: ['Time to wind down', 'Bed soon keeps tomorrow on track.'],
  screens: ['Screens down soon', 'Put your phone away before bed.'],
  drinks: ['Last drink of the evening', 'Ease off drinks now, for a less broken night.'],
  fasting: ['Eating window', 'Your eating times have changed.'],
};

export function reminders(s: ReminderSettings): Reminder[] {
  const water: string[] = [];
  if (s.water.on && s.water.every > 0) for (let m = minutes(s.water.from); m <= minutes(s.water.to); m += s.water.every * 60) water.push(clock(m));
  // After the last drink there are no more nudges to drink.
  const cut = s.drinks.on ? s.drinks.times[0] : undefined;
  const sips = cut && cut > s.water.from ? water.filter((t) => t < cut) : water;
  const list = (kind: Kind, times: string[]) => [...new Set(times.filter(Boolean))].map((time) => ({ id: `${kind}-${time}`, kind, time, title: TEXT[kind][0], body: TEXT[kind][1] }));
  return [...list('water', sips), ...list('meals', s.meals.on ? s.meals.times : []), ...list('supplements', s.supplements.on ? s.supplements.times : []), ...list('sleep', s.sleep.on ? s.sleep.times : []), ...list('screens', s.screens.on ? s.screens.times : []), ...list('drinks', s.drinks.on ? s.drinks.times : [])].sort((a, b) => a.time.localeCompare(b.time));
}

/** A time so many minutes before bed. */
export const beforeBed = (bedtime: string | undefined, mins: number) => clock((minutes(bedtime || '23:00') + 1440 - mins) % 1440);

/** Half an hour before someone's usual bedtime, as a first suggestion. */
export const windDown = (bedtime?: string) => (bedtime ? clock((minutes(bedtime) + 1410) % 1440) : DEFAULTS.sleep.times[0]);

/** Those whose time has come since the last look. */
export const due = (all: Reminder[], after: string, upTo: string) => all.filter((r) => r.time > after && r.time <= upTo);

/** A calendar file: each reminder repeats daily and sounds its own alert. */
export function calendarFile(all: Reminder[], from: string): string {
  const day = from.replaceAll('-', '');
  const events = all.flatMap((r) => [
    'BEGIN:VEVENT', `UID:apex-${r.id.replace(':', '')}@power-athlete-os`, `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T${r.time.replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', `SUMMARY:APEX: ${r.title}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${r.title}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//APEX//Reminders//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
