// Reminder choices are kept in this browser. Notifications are shown by the app itself: there is no server to push them.
import { DEFAULTS, type Reminder, type ReminderSettings } from '../engine/reminders';

const KEY = 'athlete-os:reminders';

export function loadReminders(): ReminderSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { water: { ...DEFAULTS.water, ...s.water }, meals: { ...DEFAULTS.meals, ...s.meals }, supplements: { ...DEFAULTS.supplements, ...s.supplements }, sleep: { ...DEFAULTS.sleep, ...s.sleep }, screens: { ...DEFAULTS.screens, ...s.screens }, drinks: { ...DEFAULTS.drinks, ...s.drinks }, fasting: { ...DEFAULTS.fasting, ...s.fasting } };
  } catch {
    return DEFAULTS;
  }
}
export const saveReminders = (s: ReminderSettings) => localStorage.setItem(KEY, JSON.stringify(s));

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';
export const permission = (): Permission => ('Notification' in window ? Notification.permission : 'unsupported');
export const askPermission = async (): Promise<Permission> => ('Notification' in window ? Notification.requestPermission() : 'unsupported');

export async function notify(r: Pick<Reminder, 'title' | 'body' | 'id'>): Promise<boolean> {
  if (permission() !== 'granted') return false;
  const options = { body: r.body, tag: r.id, icon: 'icons/icon-192.png' };
  try {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker) await worker.showNotification(r.title, options);
    else new Notification(r.title, options);
    return true;
  } catch {
    return false;
  }
}
