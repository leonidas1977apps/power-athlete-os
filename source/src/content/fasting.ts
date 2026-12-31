// What the body is broadly doing at each stage of a fast. General physiology in everyday words: timings vary a lot between people.
import type { Pose } from '../components/art/Guide';

export interface Stage { from: number; to: number; title: string; short: string; pose: Pose; happening: string; feel: string; helps: string }

export const STAGES: Stage[] = [
  {
    from: 0, to: 4, title: 'Digesting', short: 'Digest', pose: 'wave',
    happening: 'Your gut is breaking the meal down. Blood sugar and insulin rise, and some of the energy is put away, partly as glycogen in your liver.',
    feel: 'Comfortably full, sometimes a little sleepy.',
    helps: 'Nothing to do. A gentle walk after eating is a good habit.',
  },
  {
    from: 4, to: 12, title: 'Running on stores', short: 'Stores', pose: 'rest',
    happening: 'Digestion is winding down and insulin falls. Your liver releases stored glycogen to keep blood sugar steady. Most people do this every night.',
    feel: 'Hunger that comes and goes, often at your usual mealtimes.',
    helps: 'Water, tea or black coffee before your caffeine cut-off.',
  },
  {
    from: 12, to: 18, title: 'Switching fuel', short: 'Switch', pose: 'point',
    happening: 'The liver store is running lower, so more fat is released to burn, and the liver starts turning some of it into ketones. It is a gradual dimmer, not a switch.',
    feel: 'Waves of hunger, sometimes with irritability or a dip in focus.',
    helps: 'Hunger waves usually pass. Keep drinking water.',
  },
  {
    from: 18, to: 24, title: 'Leaning on fat', short: 'Fat', pose: 'point',
    happening: 'Liver glycogen is getting low. Fat supplies more of your energy, ketones rise, and the liver makes fresh glucose for the parts that need it.',
    feel: 'Some feel clear-headed. Others feel tired, cold or headachy.',
    helps: 'Water, and keep any exercise easy.',
  },
  {
    from: 24, to: 40, title: 'Deep fast', short: 'Deep', pose: 'care',
    happening: 'Liver glycogen is largely used up. Fat is the main fuel, and the liver builds glucose partly from protein. Water and salts matter now.',
    feel: 'Tiredness, headache or light-headedness are common.',
    helps: 'Rest or walk gently, take salts as your plan says, and eat if you feel unwell. Longer is not better.',
  },
];

export const stageAt = (hours: number) => STAGES.reduce((found, s) => (hours >= s.from ? s : found), STAGES[0]);

export const CLEAN_UP = 'Autophagy is how cells break down and recycle worn-out parts. It goes on all the time. In animals, fasting clearly turns it up. In people, nobody yet knows whether, when or where a fast of a day or so does, so APEX does not put an hour on it.';

/** How full each fuel is drawn, from 0 to 1. A picture of the trend, not a measurement. */
export function fuels(hours: number) {
  const at = (points: [hour: number, level: number][]) => {
    const next = points.findIndex(([h]) => h >= hours);
    if (next <= 0) return points[next === 0 ? 0 : points.length - 1][1];
    const [h0, l0] = points[next - 1];
    const [h1, l1] = points[next];
    return l0 + ((hours - h0) / (h1 - h0)) * (l1 - l0);
  };
  return {
    meal: at([[0, 1], [2, 0.7], [5, 0]]),
    liver: at([[0, 0.7], [4, 1], [12, 0.6], [18, 0.35], [24, 0.12], [40, 0.08]]),
    fat: at([[0, 0.15], [4, 0.2], [12, 0.4], [18, 0.6], [24, 0.8], [40, 0.95]]),
  };
}
