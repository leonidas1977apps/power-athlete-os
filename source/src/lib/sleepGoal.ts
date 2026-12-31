/** Minutes of sleep aimed for until the person picks their own: the low end of the adult 7 to 9 hours. */
export const SLEEP_GOAL = 420;
/** The choices offered, in minutes. */
export const SLEEP_CHOICES = [360, 390, 420, 450, 480, 510, 540, 570, 600];

/** The shortest target offered: teenagers are usually advised 8 to 10 hours. */
export const sleepFloor = (age?: number) => (age != null && age < 18 ? 480 : SLEEP_CHOICES[0]);
/** The target that counts for this person, whatever is stored. */
export const sleepGoalFor = (stored?: number, age?: number) => Math.max(sleepFloor(age), stored ?? (age != null && age < 18 ? 480 : SLEEP_GOAL));
