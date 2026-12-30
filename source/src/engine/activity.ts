// Steps: the range offered for a daily goal, and how far a day has got.
/**
 * The slider's limits and starting point. A 2025 review in The Lancet Public Health (Ding and others) found
 * clearly better health around 7,000 steps a day than around 2,000, with gains levelling off beyond that.
 */
export const STEPS = { min: 4000, max: 15000, every: 500, suggested: 7000 };

export const stepsLine = (steps: number, goal: number) => (steps >= goal ? 'Goal reached' : `${(goal - steps).toLocaleString('en-GB')} to go`);
