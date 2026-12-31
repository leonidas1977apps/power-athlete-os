// What changed in each build, newest first. Every item has a code (build.position) to quote when reporting a problem,
// so only ever add to the end of a build's list: never reorder or remove.
export interface Release { build: number; date: string; title: string; items: string[] }

export const RELEASES: Release[] = [
  { build: 36, date: '2026-12-31', title: 'Analysis, fasting guide and snags', items: ['AI analysis tries again by itself when the service is busy, and with Gemini tries a second model', 'The analysis has its own card under the button, with a timer and Try again', 'It is now told your goal, targets, setup answers and the period before, with steps and energy burned', 'New on fasting cards: what is happening in your body, stage by stage', 'What to train today and the day’s recommendation are one card', 'Steps, energy burned and the Log week can step back to earlier weeks', 'Readiness shows a question mark until there is something to go on', 'Reminder times show in full, without the clock icon', 'Progress photo buttons are now Photo and Upload', 'The caffeine label reads Open or No more', 'Setup shows the training week it would plan', 'The intro and setup screens take on the new look'] },
  { build: 35, date: '2026-12-31', title: 'Greeting and past days', items: ['Today greets you by name with morning, afternoon or evening', 'Tap an earlier day on the circle card to see what was recorded and why it earned its medal', 'The streak count is quieter and reads as days streak', 'The rest day line no longer wraps awkwardly'] },
  { build: 34, date: '2026-12-30', title: 'Steps, energy and sleep stages', items: ['Google Health sync brings in steps, energy burned and HRV', 'Steps card on Today with a goal you set, also asked at setup', 'Energy burned card under Today’s food, split into resting and active', 'Sleep stage graph in Trends for synced nights', 'Trends ranges of day, week, month, 3 months, year and all, with arrows to go back', 'Set-up checklist on Today, which returns on the fifth opening after you dismiss it', 'Thumbs up closes the tip and folds away the meal sequence', 'Meal sequence now sits with your food'] },
  { build: 33, date: '2026-12-30', title: 'Motion and rewards', items: ['A short message when you finish a goal or pass a weight step', 'A full screen for a completed day, streaks of 7, 30, 100 and 365 days, and your target weight', 'Short sounds, off until you turn them on under Plan, Sound and feel', 'Vibration and celebrations have their own switches there', 'Screens slide and fade, figures roll to their new value'] },
  { build: 32, date: '2026-12-30', title: 'New look', items: ['A circle at the top of Today shows the percent of the day filled in', 'Dark theme on true black, with a colour for each kind of record', 'Light theme in warm ivory and deep green', 'Gradient on the circle and the + button', 'Card titles in ordinary capitals'] },
  { build: 31, date: '2026-12-30', title: 'Sleep sync', items: ['Google Health sync brings in sleep, with REM and deep minutes', 'Sleep you typed in is never replaced'] },
  { build: 30, date: '2026-12-30', title: 'Training count fixed', items: ['The Week view counts imported and logged sessions, not only days given an intensity', 'The Week view says it covers the last 7 days'] },
  { build: 29, date: '2026-12-30', title: 'Streak spacing', items: ['The streak key has room above the line under it'] },
  { build: 28, date: '2026-12-30', title: 'Reliable opening', items: ['If your records do not answer, the app tries again by itself', 'Apex lets go of your records when the phone freezes it in the background', 'Nothing is written at start-up unless something changed', 'The stuck screen says what to do and gives details you can copy'] },
  { build: 27, date: '2026-12-30', title: 'What’s new', items: ['After an update you see what changed', 'Choose to carry on, run setup again or start from the beginning', 'Change log under Plan, with a reference code for every item', 'The streak and training plan panels open with the same chevron', 'Medals are plain colours, without lines', 'The training plan panel has a title, and its week arrows are no longer buttons'] },
  { build: 26, date: '2026-12-30', title: 'Your eating times', items: ['Set your usual first meal, later nights and days off', 'A late meal moves the next opening, with a one-tap override', 'Prompts when your eating window opens and closes', 'The eating window sits near the top of Today'] },
  { build: 25, date: '2026-12-30', title: 'Workout logging redesigned', items: ['Log an activity: choose, fill in, save', 'Tap a saved activity to change or delete it', 'Unsaved entries are kept until you finish or cancel', 'Choose water, meal, supplement and sleep reminders at setup'] },
  { build: 24, date: '2026-12-30', title: 'Clearer workout cards', items: ['Workout cards show the day they are saved to'] },
  { build: 23, date: '2026-12-30', title: 'Cleaner imports', items: ['Unnamed watch sessions with no calories are left out'] },
  { build: 22, date: '2026-12-30', title: 'Your own names', items: ['Name the watch sessions called “Workout”', 'Delete chosen kinds of entry from Dev tools'] },
  { build: 21, date: '2026-12-30', title: 'Google Health', items: ['Pilot: sync workouts from Google Health'] },
  { build: 20, date: '2026-12-30', title: 'Calories burned', items: ['You stay signed in', 'Import several workout files at once', 'Workout calories count towards your energy target', 'Redesigned energy and food card'] },
  { build: 19, date: '2026-12-30', title: 'Watch files', items: ['Import .fit files from Amazfit, Garmin and other watches'] },
  { build: 18, date: '2026-12-30', title: 'Comfort and control', items: ['Refreshing no longer signs you out', 'No pinch zoom, and three text sizes', 'Demo mode with made-up records', 'Full-screen trend comparison', 'Reminders only with your consent', 'Entries are made on Log, and water shows as a percentage', 'Version number on the sign-in screen'] },
  { build: 17, date: '2026-12-30', title: 'Open alpha', items: ['Alpha note on the sign-in screen', 'Newer versions install from the sign-in screen'] },
  { build: 16, date: '2026-12-30', title: 'Stuck panel fixed', items: ['DNA notes no longer stay stuck over other tabs'] },
  { build: 15, date: '2026-12-30', title: 'Coaching depth', items: ['Workout tracker with sets, rest timer and history', 'What to train today, based on readiness', 'Body composition and sleep stages', 'Choose whether documents override your entries', 'Collapsible streak, clearer units and food guide colours'] },
  { build: 14, date: '2026-12-30', title: 'Motivation and safety', items: ['Weekly streaks with medals', 'New intro sound and two-button tips', 'Safer allergy wording, recovery and caffeine checks', 'A gentle starter plan'] },
  { build: 13, date: '2026-12-30', title: 'Smarter cautions', items: ['DNA report adds cautions and advice', 'Better allergy name matching', 'Sample months with next steps'] },
  { build: 12, date: '2026-12-30', title: 'Updates on demand', items: ['Check for updates button in Advanced settings'] },
  { build: 11, date: '2026-12-30', title: 'Your buddy', items: ['Silhouette buddy with skin shades', 'Greeting by name and clearer wording', 'The Today heading fits the screen'] },
  { build: 10, date: '2026-12-30', title: 'Account control', items: ['Show password and live password rules', 'Floating log button', 'Account menu with log out and two-step delete'] },
  { build: 9, date: '2026-12-30', title: 'Daily habits', items: ['Water tracking', 'Reminders', 'Progress reports', 'App lock with password and biometrics'] },
  { build: 8, date: '2026-12-30', title: 'Live food camera', items: ['The food camera runs inside the app'] },
  { build: 7, date: '2026-12-30', title: 'Food warnings', items: ['The food camera opens the camera', 'Warnings for likely ingredients and sensitivities', 'Line icons for mood and better joint care spacing'] },
  { build: 6, date: '2026-12-30', title: 'Brand tidy-up', items: ['The brand line stays on one line on narrow phones'] },
  { build: 5, date: '2026-12-30', title: 'APEX', items: ['Renamed to APEX, powered by Power Athlete OS'] },
  { build: 4, date: '2026-12-30', title: 'Training and mood', items: ['Workout tracker and watch file import', 'Mood journal', 'Choice of camera', 'Gemini and OpenAI as AI options', 'Training buddies and new setup screens'] },
  { build: 3, date: '2026-12-29', title: 'Logging made easy', items: ['Food entry by camera, barcode or typing', 'Quick log and week view', 'Allergies, sore joints and injuries', 'Planned events and progress photos', 'Document import', 'Intro, guides and tips'] },
  { build: 2, date: '2026-12-29', title: 'Made personal', items: ['Setup questions with your own calorie and macro targets', 'Food goal bars and a food diary', 'Training phases with explanations', 'Light and dark themes and easier reading', 'No personal body targets shipped with the app'] },
  { build: 1, date: '2026-12-29', title: 'The first app', items: ['Today’s plan, daily log, trends and biology screens', 'Supplements, readiness and symptom tracking', 'Installs to the home screen, works offline, with backup'] },
];

export const code = (build: number, i: number) => `APX-${build}.${i + 1}`;

/** What someone has not seen yet. With no record of an earlier visit, just the current build. */
export function unseen(current: number, seen?: number): Release[] {
  return RELEASES.filter((r) => r.build <= current && (seen != null && seen < current ? r.build > seen : r.build === current));
}
