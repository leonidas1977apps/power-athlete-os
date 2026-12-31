// What an imported DNA report changes. It only ever adds caution: nothing here removes something a person declared.
// The wording and any times come from the report itself.
import type { Genetics, Trait } from '../types';
import type { Metrics } from './report';
import { isCut } from './docImport';

const about = (t: Trait) => `${t.title} ${t.genes.join(' ')}`.toLowerCase();

const FOODS: { key: string; topic: RegExp; concern: (result: string) => boolean }[] = [
  { key: 'lactose', topic: /lactose|lactase/, concern: (r) => /intoleran|non.?persist|low lactase|reduced/.test(r) },
  { key: 'gluten', topic: /c(o)?eliac|gluten/, concern: (r) => /high|raised|increased|positive|sensitiv|predispos/.test(r) && !/\b(no|not|low|lower|unlikely|negative|normal)\b/.test(r) },
];

/** Food watch keys the report calls for, leaving out any the person already declared. */
export function dnaCautions(genetics: Genetics, declared: string[] = []): { key: string; from: string }[] {
  return FOODS.flatMap(({ key, topic, concern }) => {
    const trait = genetics.traits.find((t) => topic.test(about(t)) && concern(t.result.toLowerCase()));
    return trait && !declared.includes(key) ? [{ key, from: `${trait.title}: ${trait.result}` }] : [];
  });
}

/** An earlier caffeine cut-off, only when the report names a time. It can bring the cut-off forward, never back. */
export function dnaCutoff(current: string, genetics: Genetics): { time: string; from?: string } {
  let best: { time: string; from?: string } = { time: current };
  // A cut-off in the small hours belongs to someone who sleeps by day, so a clock time from a report does not fit.
  if (current < '08:00') return best;
  for (const t of genetics.traits) {
    if (!/caffeine/.test(`${t.title} ${t.rule}`.toLowerCase())) continue;
    const found = /caffeine[^.]*?\b(?:after|by|before)\s+(\d{1,2}):([0-5]\d)/i.exec(t.rule);
    if (!found) continue;
    const time = `${found[1].padStart(2, '0')}:${found[2]}`;
    if (time >= '08:00' && time < best.time) best = { time, from: `${t.title}: ${t.result}` };
  }
  return best;
}

const RELEVANT = /caffeine|lactose|c(o)?eliac|gluten|salt|sodium|fat|carb|sugar|omega|vitamin|diet|detox|recovery|injury|sleep|chronotype|aerobic|power/;
const CONCERN = /high|raised|increased/i;

/** The report's own advice, most pressing first. Anything that breaks the person's health limits is left out. */
export function dnaAdvice(genetics: Genetics, limits: Metrics['limits'], max = 3): { title: string; advice: string }[] {
  if (limits.under18) return [];
  const barred = [
    /\b(mg|mcg|iu)\b/i, // Supplement doses are not repeated as advice.
    limits.noFasting && /\bfasting\b|\bfasts?\b(?! metaboli)|omad/i,
    limits.noCalorieCut && /deficit|calorie|weight loss|fat loss/i,
    limits.hideNumbers && /calorie|kcal|macro|carb|%/i,
  ].filter((x): x is RegExp => !!x);
  return genetics.traits
    .filter((t) => t.rule && !isCut(t) && RELEVANT.test(about(t)) && !barred.some((b) => b.test(t.rule)))
    .sort((a, b) => Number(CONCERN.test(b.result)) - Number(CONCERN.test(a.result)))
    .slice(0, max)
    .map((t) => ({ title: t.title, advice: t.rule }));
}
