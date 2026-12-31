// Things the app can do that have not been tried yet, offered on Today until dismissed.
export interface Facts {
  hasGoal: boolean; hasStepGoal: boolean; synced: boolean; reminders: boolean; lock: boolean;
  chimes: boolean; food: boolean; photo: boolean; backup: boolean;
}

/** Where each one is done: a tab, and the part of it to bring into view. */
export const ITEMS = [
  { id: 'hasGoal', label: 'Set your goal', tab: 'setup', find: '' },
  { id: 'hasStepGoal', label: 'Choose your daily step goal', tab: 'today', find: 'steps' },
  { id: 'food', label: 'Log your first food', tab: 'log', find: 'food' },
  { id: 'synced', label: 'Bring in data from Google Health', tab: 'log', find: 'health-sync' },
  { id: 'reminders', label: 'Turn on reminders', tab: 'account', find: 'reminders' },
  { id: 'lock', label: 'Lock the app with a password', tab: 'account', find: 'login' },
  { id: 'chimes', label: 'Turn on confirmation sounds', tab: 'account', find: 'sound' },
  { id: 'photo', label: 'Add a progress photo', tab: 'log', find: 'photos' },
  { id: 'backup', label: 'Save a backup of your records', tab: 'account', find: 'backup' },
] as const satisfies readonly { id: keyof Facts; label: string; tab: string; find: string }[];

export const checklist = (facts: Facts) => ITEMS.map((i) => ({ ...i, done: facts[i.id] }));

/** After being dismissed it stays away, then comes back on the fifth opening. */
export const AGAIN_AFTER = 5;
export const showAgain = (opens: number, dismissedAt: number | null) => dismissedAt == null || opens - dismissedAt >= AGAIN_AFTER;
