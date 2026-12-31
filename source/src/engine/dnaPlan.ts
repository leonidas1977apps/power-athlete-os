// How an imported DNA report shapes the training plan and daily targets. It only ever adds caution,
// and a figure is used only when the report itself names it.
import type { Genetics, Profile, Trait } from '../types';
import { guard } from './targets';
import { isCut } from './docImport';

export interface Share { pct: number; from: string }

export interface DnaPlan {
  /** Hard sessions need 48 hours between them. */
  spacing?: string;
  /** Raised risk of tendon or soft-tissue injury. */
  tendons?: string;
  /** Pain signals should be acted on early. */
  pain?: string;
  /** Sharper later in the day. */
  late?: string;
  /** Responds quickly to aerobic work. */
  aerobic?: string;
  carbs?: Share;
  satFat?: Share;
  salt?: { grams: number; from: string };
}

export const said = (t: Trait) => `${t.title}: ${t.result}`;

/** The first note whose title matches and whose own wording shows it applies. */
const find = (g: Genetics, title: RegExp, applies: (result: string, rule: string) => boolean) =>
  g.traits.find((t) => title.test(t.title.toLowerCase()) && applies(t.result.toLowerCase(), t.rule.toLowerCase()));

/** The figure a note names, only if it is in a sensible range. */
function figure(g: Genetics, title: RegExp, pattern: RegExp, min: number, max: number) {
  for (const t of g.traits) {
    if (!title.test(t.title.toLowerCase())) continue;
    const value = Number(pattern.exec(t.rule)?.[1]);
    if (value >= min && value <= max) return { value, from: said(t) };
  }
}

const RAISED = /medium|moderate|high|raised|increased|elevated/;

export function dnaPlan(genetics: Genetics): DnaPlan {
  const plan: DnaPlan = {};
  const set = (key: 'spacing' | 'tendons' | 'pain' | 'late' | 'aerobic', t?: Trait) => { if (t) plan[key] = said(t); };
  set('spacing', find(genetics, /recovery/, (r) => /medium|moderate|slow|low|poor|reduced/.test(r)));
  set('tendons', find(genetics, /injur|tendon|ligament|soft.?tissue/, (r) => RAISED.test(r)));
  set('pain', find(genetics, /pain|warrior|strategist|comt/, (r, rule) => /strategist/.test(r) || /lower(ed)? pain (threshold|tolerance)/.test(`${r} ${rule}`)));
  set('late', find(genetics, /chronotype/, (r) => /owl|evening|late/.test(r)));
  set('aerobic', find(genetics, /aerobic|vo2/, (r) => /high|rapid|strong|good|above/.test(r)));
  const carbs = figure(genetics, /carb/, /carb[a-z]*[^.%]{0,40}?\b(\d{2})\s?%/i, 20, 55);
  if (carbs) plan.carbs = { pct: carbs.value, from: carbs.from };
  const fat = figure(genetics, /saturated fat/, /saturated fat[^.%]{0,40}?\b(\d{1,2})\s?%/i, 5, 10);
  if (fat) plan.satFat = { pct: fat.value, from: fat.from };
  const salt = figure(genetics, /salt|sodium/, /\b(\d(?:\.\d)?)\s?g\s+(?:of\s+)?salt/i, 3, 6);
  if (salt) plan.salt = { grams: salt.value, from: salt.from };
  return plan;
}

/** Changes to eating targets are for healthy adults only; otherwise they are for a care team to agree. */
export const dietShares = (genetics: Genetics | undefined, p: Profile): Pick<DnaPlan, 'carbs' | 'satFat' | 'salt'> => {
  if (!genetics || guard(p).noFasting || guard(p).hideNumbers) return {};
  const { carbs, satFat, salt } = dnaPlan(genetics);
  return { carbs, satFat, salt };
};

export interface Effect { text: string; from: string }

/** Everything the report changes, in plain words, and the notes that are kept for reading only. */
export function dnaEffects(genetics: Genetics, p?: Profile | null): { training: Effect[]; food: Effect[] } {
  const plan = dnaPlan(genetics);
  const share = p ? dietShares(genetics, p) : {};
  const list = (rows: [string | undefined, string][]) => rows.flatMap(([from, text]) => (from ? [{ text, from }] : []));
  return {
    training: list([
      [plan.spacing, 'Two hard days are never planned back to back. A second one is eased.'],
      [plan.tendons, 'Training days remind you about tendon care and warming up.'],
      [plan.pain, 'Training days tell you to stop at the first niggle.'],
      [plan.late, 'Hard days suggest training later if you slept badly.'],
      [plan.aerobic, 'Cardio advice is backed by your aerobic result.'],
    ]),
    food: list([
      [share.carbs?.from, `Carbohydrate target is held to ${share.carbs?.pct}% of calories.`],
      [share.satFat?.from, `Saturated fat limit is ${share.satFat?.pct}% of calories.`],
      [share.salt?.from, `Salt limit is ${share.salt?.grams}g a day.`],
    ]),
  };
}

/** Notes that change nothing in the app, so nobody is left thinking they do. */
export function unusedNotes(genetics: Genetics, used: string[]) {
  return genetics.traits.filter((t) => !used.includes(said(t)) && !isCut(t)).map((t) => t.title);
}
