// Gentle warnings while there is still time to act on them. Never shown where calorie figures are hidden.
import type { FoodEntry } from '../types';
import { toClock } from './eating';

/** Grams of sugar in one meal or food from which it is called out. */
export const HIGH_SUGAR_G = 15;
const NEAR = 0.85;

export interface Warning { key: string; tone: 'warn' | 'info'; title: string; text: string }
export interface Targets { kcal: number; carbs: number; fat: number; sugar: number }

export interface WarningInput {
  entries: FoodEntry[];
  /** Food being looked over and not yet saved: one meal. */
  extra?: Partial<FoodEntry>[];
  targets: Targets;
  fasting: boolean;
  /** Minutes past midnight, for the day itself; leave out for an earlier day. */
  now?: number;
  window?: { open: number; close: number } | null;
}

const sum = (list: Partial<FoodEntry>[], key: 'kcal' | 'carbs' | 'fat' | 'sugar') => list.reduce((n, e) => n + (e[key] ?? 0), 0);
const g = (n: number) => `${Math.round(n)} g`;
const kcal = (n: number) => `${Math.round(n).toLocaleString('en-GB')} kcal`;

export function foodWarnings({ entries, extra = [], targets, fasting, now, window }: WarningInput): Warning[] {
  if (fasting) return [];
  const out: Warning[] = [];
  const add = (key: string, title: string, text: string, tone: Warning['tone'] = 'warn') => out.push({ key, title, text, tone });
  const all = [...entries, ...extra];

  const meal = sum(extra, 'sugar');
  if (extra.length) {
    if (meal >= HIGH_SUGAR_G) add('sugar-meal', 'High-sugar meal', `This one has ${g(meal)} of sugar.`);
  } else {
    const sweet = entries.filter((e) => (e.sugar ?? 0) >= HIGH_SUGAR_G).at(-1);
    if (sweet) add('sugar-meal', 'High-sugar food logged', `${sweet.name} had ${g(sweet.sugar!)} of sugar.`);
  }
  if (sum(all, 'sugar') > targets.sugar) add('sugar-day', 'Sugar is over for today', `${g(sum(all, 'sugar'))} of ${g(targets.sugar)}. Choose something unsweetened next.`);

  const eaten = sum(all, 'kcal');
  if (eaten >= targets.kcal) add('kcal', 'You have eaten enough for today', `That is your ${kcal(targets.kcal)} target. Stop here if you can. If you are truly hungry, keep it to lean protein or vegetables.`);
  else if (eaten >= targets.kcal * NEAR) add('kcal', 'Nearly at your calorie target', `${kcal(targets.kcal - eaten)} left. Make the next thing you eat your last.`);

  for (const [key, name] of [['carbs', 'Carbs'], ['fat', 'Fat']] as const) {
    const have = sum(all, key);
    if (have > targets[key]) add(key, `${name} over target`, `${g(have)} of ${g(targets[key])} today.`);
    else if (have >= targets[key] * NEAR) add(key, `${name} close to target`, `${g(targets[key] - have)} left today.`);
  }

  // Not logged, with the time to do it running out.
  if (now != null && !extra.length) {
    const logged = eaten ? `You have logged ${kcal(eaten)} of ${kcal(targets.kcal)}.` : 'Nothing is logged yet today.';
    const late = 'If you have eaten, log it now, or today will not show against your target.';
    if (window) {
      if (now >= window.open && now <= window.close && window.close - now <= 90 && eaten < targets.kcal * 0.7) {
        add('window', `Eating window closes at ${toClock(window.close)}`, `${logged} ${window.close - now} minutes left. ${late}`);
      } else if (now > window.close && eaten < targets.kcal * 0.5) add('window', 'Your eating window has closed', `${logged} ${late}`, 'info');
    } else if (now >= 20 * 60 && eaten < targets.kcal * 0.5) add('window', 'Today is not fully logged', `${logged} ${late}`, 'info');
  }
  return out;
}
