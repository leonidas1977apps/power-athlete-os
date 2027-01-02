// Every explanation behind an ⓘ button. Figures come from the live settings, so edits are reflected here.
import { coachName } from './lib/coachName';
import type { Config } from './db';

export interface Help { title: string; what: string; why?: string; how?: string[] }

type Ctx = Pick<Config, 'protocol' | 'athlete'>;

const entries = {
  // ---- Today ----
  streaks: () => ({
    title: 'Streaks',
    what: 'Enter anything on a day and it joins your streak. The circle shows the percent of today filled in, and the medal does the same for each day.',
    why: 'Turning up and writing things down is what gives the plan and reports something to work with.',
    how: ['Bronze: something entered. Silver: about half of the day’s goals. Gold: nearly all. Diamond: all of them.', 'Tap an earlier day in the week to see what was recorded and why it earned that medal.', 'On a rest day, resting is the goal. Tap "I\'m resting". Light activity counts too; a hard session does not.', 'Water counts once you reach your target. Supplements appear only if you track them.', 'An empty today does not break the streak until the day is over.'],
  }),
  trainingBlock: ({ protocol: p }: Ctx) => ({
    title: 'Training block',
    what: `A repeating ${p.mesocycle.weeks}-week wave: build for ${p.mesocycle.weeks - 1} weeks, then deload in week ${p.mesocycle.deloadWeek}.`,
    why: 'Fatigue builds up more quickly than fitness shows. A planned easy week lets joints, tendons and the nervous system catch up before they force you to stop.',
  }),
  buildWeek: () => ({
    title: 'Build week',
    what: 'A normal training week. Add a little weight or a rep where the last week felt controlled.',
    how: ['Stop each set with 1 to 2 good reps still in the tank (RIR 1 to 2).', 'Keep hard days apart by at least 48 hours.'],
  }),
  deloadWeek: ({ protocol: p }: Ctx) => ({
    title: 'Deload week',
    what: 'A deliberately easy week. You still train, just much less.',
    why: 'This is when the work from the build weeks is absorbed.',
    how: [`Lifting sets are cut by about ${p.mesocycle.deloadSetCutPct}%.`, 'Cardio stays at Zone 2, mobility or light padel.', 'Long fasts pause and you eat on a gentle 16:8.'],
  }),
  fortnight: () => ({
    title: 'Fortnight: Week A and Week B',
    what: 'The schedule repeats every 14 days, alternating two kinds of week.',
    why: 'Alternating a harder reset week with a steadier one gives you the benefit of a long fast without doing it every week.',
  }),
  weekA: () => ({
    title: 'Week A: metabolic reset',
    what: 'Mostly 18:6 eating, one OMAD (one meal a day) on a rest day, and one 36 to 40 hour fast placed on rest or easy walking.',
    how: ['Never combine the long fast with hard training.'],
  }),
  weekB: () => ({
    title: 'Week B: performance consolidation',
    what: 'Steady 18:6 eating with one OMAD on a rest day, and no long fast.',
    why: 'It gives training quality and recovery the priority.',
  }),
  foodPhase: ({ protocol: p }: Ctx) => ({
    title: 'Food phase',
    what: `You alternate between fat loss and a planned diet break. A break of ${p.dietBreak.breakDays} days arrives after every ${p.dietBreak.deficitWeeks} weeks, or sooner when a weight milestone is reached.`,
    why: 'Long stretches of dieting slow progress and wear down adherence. Planning the pause stops it happening by accident.',
  }),
  fatLoss: () => ({
    title: 'Fat loss',
    what: 'You are eating a little less than you burn, with protein kept high to protect muscle.',
  }),
  dietBreak: () => ({
    title: 'Diet break',
    what: 'A planned spell of eating at maintenance: enough to hold your weight steady. It is part of the plan, not a lapse.',
    why: 'It helps recovery, hormones and your head before the next stretch of fat loss.',
    how: ['Long fasts pause; eat on 16:8.', 'Keep training as planned.'],
  }),
  metabolicMode: ({ protocol: p }: Ctx) => ({
    title: 'Metabolic mode',
    what: 'How to eat today: your eating window and protein target.',
    how: [
      `18:6: fast for 18 hours and eat between ${p.windows['18:6'].start} and ${p.windows['18:6'].end}.`,
      `16:8: a gentler window, ${p.windows['16:8'].start} to ${p.windows['16:8'].end}.`,
      'OMAD: one meal a day.',
      `36 to 40 hour fast: water and electrolytes only. Re-feed: the careful first meals afterwards.`,
    ],
  }),
  readiness: ({ protocol: p }: Ctx) => ({
    title: 'Readiness',
    what: 'A traffic light for how hard to train today, set by your sleep, your HRV (heart rate variability, a recovery signal) and whether you have just had hard days.',
    why: 'Training hard on a poorly recovered body is how injuries and stalls begin.',
    how: [
      `Green: sleep of ${p.readiness.greenSleepMin / 60} hours or more and HRV of ${p.readiness.greenHrvMs} ms or more. Train as planned.`,
      'Amber: ease off. Leave 2 to 3 reps in reserve and skip intervals.',
      `Red: sleep under ${p.readiness.redSleepBelowMin / 60} hours, HRV under ${p.readiness.redHrvBelowMs} ms, or two hard days in a row. Walk and sleep.`,
    ],
  }),
  eatingWindow: () => ({
    title: 'Eating window and fasting timer',
    what: 'A countdown to when your eating window opens or closes. During a long fast it counts up, and shows when to prepare for your first meal.',
    how: ['Set your usual first meal, the nights you eat later and any days off. The window length follows your pattern.', 'Ate late? Say so on the card. The next opening moves back so the fast is just as long, but never by more than 4 hours. You can also keep your usual time.', 'Fasting is a tool, not a test. If you feel unwell, eat.', 'Tap "Start extended fast" only for the planned 36 to 40 hour fast. It always asks you to confirm.', 'End a fast early if you feel faint, confused or notice palpitations, and get medical advice.'],
  }),
  caffeine: ({ protocol: p }: Ctx) => ({
    title: 'Caffeine cut-off',
    what: `The time after which to have no more caffeine today: ${p.caffeineCutoff}.`,
    why: 'Caffeine can still disturb sleep hours later, and sleep drives tomorrow\'s readiness. In pregnancy the usual daily limit is 200 mg.',
  }),
  bug: () => ({
    title: 'Report a bug',
    what: 'Tell us what went wrong. Say which screen you were on and what you tapped.',
    how: ['You can type, or speak where your browser can turn speech into text.', 'What you write is kept here until it is sent.'],
  }),
  rir: () => ({
    title: 'RIR, reps in reserve',
    what: 'How many more good reps you could have done when you stopped a set.',
    how: [
      'RIR 1 to 2: stop when you could manage only one or two more with good form.',
      'RIR 3 or more: comfortably hard, with plenty left. Used on easier weeks.',
      'Not sure? Stop when the next rep would slow right down or your form would slip.',
    ],
  }),
  training: () => ({
    title: 'Training and prehab',
    what: 'Today\'s session. Prehab means small exercises that strengthen tendons and joints before they start complaining.',
    how: [
      '3 × 8 to 10 means three sets of eight to ten reps.',
      'Lifting days end with easy steady cardio, at a pace where you can still talk.',
      'The time shown is an estimate from the sets planned.',
      'RIR is "reps in reserve": how many more good reps you could have done.',
      'Low, Med and High describe how hard the day is.',
      'Sore somewhere? Use the buttons at the bottom to swap in kinder exercises.',
    ],
  }),
  mealSequence: ({ protocol: p }: Ctx) => ({
    title: 'Meal sequence',
    what: 'The order to eat a meal in: greens, then protein, then carbohydrate.',
    why: 'Fibre and protein first gives a gentler rise in blood sugar.',
    how: [`On training days, spread protein across ${p.protein.pulses} meals or shakes.`],
  }),
  supplements: () => ({
    title: 'Supplements and hydration',
    what: 'A tick list by time of day. It changes with the type of day, so fasting and rest days show different items.',
    how: ['Tick as you go; ticks are saved for today.', 'Switch on "High-sweat session" to add electrolytes.', 'Check anything new with a pharmacist or doctor, especially alongside medication.'],
  }),

  steps: () => ({
    title: 'Steps',
    what: 'The steps counted today, against the goal you chose. They arrive when you sync Google Health.',
    why: 'Everyday walking adds up to more than most people expect, and it is kind to recovery.',
    how: ['A 2025 review in The Lancet Public Health found clear benefits around 7,000 steps a day. It is a research finding, not an official target.', 'Sync again later in the day to bring the figure up to date.'],
  }),
  accountDetails: () => ({
    title: 'Account details',
    what: 'The things about you and your account: your sign-in settings, deleting your account and, with an AI coach, your picture.',
    why: 'Logging out stays one tap away at the top, and the rest is kept out of the way until you want it.',
  }),
  energyBurned: () => ({
    title: 'Energy burned',
    what: 'Everything you have burned today, as measured by your watch. Resting is the basal metabolic energy your body uses just staying alive; active is what moving adds.',
    why: 'It shows how much of your burn comes from moving about.',
    how: ['Dashed marks on the graph (or a full ring, in the simple view) are what your plan expects you to burn each day. Training days are higher than rest days.', '“Goal reached on” counts the days shown that met their own mark.', 'Resting is worked out as the total less the active figure.', 'Your food target is not changed by these figures.', 'It starts from nothing each day, and updates when you sync.'],
  }),
  sleepStages: () => ({
    title: 'Sleep stages',
    what: 'The night from going to bed to getting up, showing when you were awake, dreaming (REM), in light sleep or in deep sleep.',
    why: 'Deep sleep does much of the physical repair, and REM helps memory and mood.',
    how: ['Watches estimate stages from movement and heart rate, so treat one night lightly and watch the pattern.', 'Only nights synced from Google Health have this timeline.'],
  }),
  dailyGoal: () => ({
    title: 'Your daily target',
    what: 'What you burn, how much to eat for your goal, and how far you are through it. Burn is your resting energy, plus daily life, plus exercise. Workouts you record or import replace the exercise estimate, so add every session. Watch and formula figures are both estimates.',
    why: 'Body weight follows the balance between what you eat and what you burn, over weeks. One day either way matters very little.',
    how: [
      'Resting energy uses the Mifflin-St Jeor formula. Daily life and exercise are added on top.',
      'When you log a session it replaces the weekly average, so a hard day allows more food than a rest day.',
      'Calories, carbs, fat, saturated fat, sugars and salt are limits. Protein and fibre are things to reach.',
      'Total sugars include those naturally in fruit and milk. The NHS limit for added, "free" sugars is 30g a day, within a total of 90g.',
      'Insulin rising after a meal is normal and healthy. There is no official sugar limit per meal. Fibre, protein, eating carbs last and a short walk all soften the rise.',
      'If you have diabetes or take blood sugar medicine, follow your care team rather than these figures.',
    ],
  }),

  // ---- Log ----
  checkin: () => ({
    title: 'Morning check-in',
    what: 'Thirty seconds after waking. It sets today\'s readiness light.',
    how: [
      'HRV: heart rate variability in milliseconds, from your wearable.',
      'Resting HR: your lowest heart rate at rest.',
      'Lumen: 1 to 5 from the breath device, if you use it. Higher means burning more carbohydrate.',
      'Readiness score: the 0 to 100 figure from your watch or ring, such as Amazfit HybridCharge. Under 50 eases the day; under 25 makes it recovery.',
      'Symptoms: tap any you notice.',
    ],
  }),
  cleanScan: () => ({
    title: 'Clean Scan',
    what: 'A weigh-in taken the same way every time, so the trend can be trusted.',
    how: ['After your first visit to the toilet and before drinking anything.', 'Both boxes must be ticked to save body readings.', 'Hume is the daily scale; BioAge is the occasional gym scan. They are kept apart because they read differently.'],
  }),
  week: () => ({
    title: 'Your week',
    what: 'The last seven days, today included, added together.',
    how: ['The daily average only counts days where you logged food, so a forgotten day does not make it look lower.', 'Weight moves day to day with water and salt. Judge it over weeks.'],
  }),
  injuries: () => ({
    title: 'Injury log',
    what: 'Keeps track of niggles, strains and tears until you mark them healed.',
    how: ['Exercises that load the area are swapped or left out.', 'With a strain or tear, any calorie cut is halved, because healing needs energy, and milestone dates allow extra time.', 'This does not diagnose anything. Get a tear, or pain that is not improving, looked at.'],
  }),
  events: () => ({
    title: 'Planned events',
    what: 'Tell the app about meals and days that will not follow the plan.',
    how: ['In the seven days after, your calorie target is eased a little to even things out: never by more than a tenth of a day, and never below the safe minimum.', 'If you log the food on the day, the real figure is used instead of the guess.', 'It applies to fat loss, fitness and health goals. It is off while healing, and where your answers rule out a calorie cut.'],
  }),
  sleepHabits: () => ({
    title: 'Sleep habits',
    get what() { return `How long you take to fall asleep and how often you wake shape the general advice shown here, and what ${coachName()} knows about your nights.`; },
    how: ['The advice follows NHS pages on sleep and on getting up to pass urine at night.', 'The one-hour and two-hour reminder times are starting points, not rules. Change them to suit you.', 'This does not diagnose anything. Frequent or lasting problems are worth taking to your GP.'],
  }),
  milestones: () => ({
    title: 'Your journey',
    what: 'A countdown to your target, the line you have walked so far and the planned line ahead, with a flag at each step.',
    how: ['Weight is judged on your seven-day average.', 'Drag along the line to read a day, and tap a flag for its date.', '"Try a pace" shows what a different weekly rate would do. Nothing changes until you choose "Use this pace".', 'A strain or tear that is still healing pushes the dates back.'],
  }),
  documents: () => ({
    title: 'Add from a document',
    what: 'Reads a report you already have and copies its results into Biology, after you have checked them.',
    how: ['The file is sent to the AI service you chose in your account, using your own API key, which is billed to you. Nothing else in the app is sent with it.', 'Reports add up: a new one never removes what an earlier one gave you. DNA notes are grouped under headings such as Nutrition and Stress.', 'Allergies and intolerances are added to your watch list. Foods with a measured value go into the food guide.', 'Check every figure against the original. This is a record, not medical advice.'],
  }),
  workout: () => ({
    title: 'Workout tracker',
    what: 'Records what you did: time, calories and distance for cardio, or sets, reps and weight for weights.',
    how: ['Tap Log activity, choose what you did, fill it in and tap Save. Nothing is recorded until you save.', 'Set the date on the same sheet: Today, Yesterday or any earlier day.', 'Tap a saved activity to change or delete it.', 'For weights, tick a set to copy last time\'s figures and start the rest timer.', 'If you close the sheet by accident, what you typed is kept: tap Continue.', 'Type any name. Matches appear as you type, and your own come first.', 'The full library is the public-domain Free Exercise DB, fetched once from GitHub.', 'Google Health (pilot) also brings in sleep, without replacing nights you typed in. To sync: tap Sync Google Health data, save your Google client ID once, then sign in. APEX reads your exercise and sends nothing of yours to Google. Expect to sign in again each time you come back to it.', 'Watches call a sport they do not know "Workout". Type your own name for it once when importing, and it is used from then on. Those with no calories are left out.', 'Watch file instead: on iPhone open Health, tap your picture, Export All Health Data, save the zip to Files, then import it here. FIT files (Amazfit, Garmin and others) and TCX files work too: export the workout from your watch app, then choose one file or several here. A file is read on your device and not sent anywhere.'],
  }),
  water: () => ({
    title: 'Water',
    what: 'What you have drunk today, with a mark at each quarter of your goal.',
    how: ['The recommended goal is a rule of thumb from your weight and weekly sessions: 30 ml per kg, plus 250 to 500 ml for training. Heat raises it.', 'More is not always better. Drinking very large amounts can be harmful.'],
  }),
  reminders: () => ({
    title: 'Reminders',
    what: 'Nudges to drink, eat, take supplements and get to bed, at the times you choose.',
    how: ['The app can notify you only while it is open or has just been in the background. There is no server to wake it.', 'For reminders that always arrive, add them to your device calendar. Change the times here, then delete the old calendar entries and add them again.', 'Notifications use general wording, as they can be read on a locked screen.'],
  }),
  report: () => ({
    title: 'Reports',
    what: 'The pictures, totals and first observations are worked out on this device. The AI analysis comes from the service you chose, and appears under its button.',
    how: ['It is told your goal, targets and the period before, so it can say what the figures mean for you.', 'If the service is busy it is tried again by itself, and with Gemini a second model is tried too.', 'To compare services, write a report, change service in your account, and write it again. Each service\'s latest is kept.', 'Your name, journal, mood, notes, allergies and photos are not sent.'],
  }),
  lock: () => ({
    title: 'App lock',
    what: 'A username and password, and Face ID or fingerprint, asked for after you log out. You stay signed in until then, unless you switch that off in your account.',
    how: ['It keeps someone holding your device out of the app. It does not encrypt the records stored in the browser.', 'There is no account and nothing is sent. A forgotten password cannot be recovered, only erased along with your records.', 'Face ID and fingerprint use a passkey, which your device may sync through its own password manager.'],
  }),
  wellbeing: () => ({
    title: 'Wellbeing check',
    what: 'A quick note of how you feel, out of five, with a journal if you want one.',
    how: ['It stays on this device and is never sent to any AI service.', 'Journal entries are included in your backup file, so keep that file somewhere private.', 'This is not a mental health assessment. If you are struggling, please talk to someone.'],
  }),
  photos: () => ({
    title: 'Progress photos',
    what: 'Photos of you over time, to compare side by side. They are stored only on this device.',
    how: ['Same place, same light, same pose and time of day makes changes far easier to see.', 'Photos are not included in the backup file, so deleting the app or clearing its data removes them for good.', 'Camera shows a front or side outline, your last photo of that pose faintly over it, and a timer. Prop the phone at the same height and spot each time: it cannot measure how far away you are.', 'The AI summary is optional and not a measurement: light and pose can look like change. Only if you ask, the two photos you picked are sent to the AI service you chose in your account, using your own API key.'],
  }),
  foodDiary: () => ({
    title: 'Food Entry',
    what: 'What you ate and drank on this date. Add it with the camera, a barcode, or by hand. You check the figures before anything is saved.',
    how: [
      'Barcode: looks the packet up in Open Food Facts, a free database filled in by volunteers, so compare it with the label. Only the barcode number is sent.',
      'Camera: an AI estimate from a picture. Portion size, oil and sauces are easy to get wrong. Needs your own API key, set in your account.',
      'A food guide warning is a prompt to check. No warning does not mean a food is safe.',
    ],
  }),
  photoAi: () => ({
    title: 'AI features',
    what: 'Claude, Gemini or ChatGPT can estimate a meal from a photo, read a report you choose, and comment on progress photos.',
    how: ['Each service needs its own API key, billed separately from any chat subscription.', 'Set a low spend limit on the key with that service.', 'Pictures are shrunk before they are sent, which also removes their location data.', 'Nothing is sent until you choose a photo or a file for it.'],
  }),
  session: () => ({
    title: 'Session and day',
    what: 'Fill this in after training, or at the end of the day.',
    why: 'Logged intensity is what lets the app spot back-to-back hard days.',
    how: ['Intensity is how hard it felt, not how hard it was planned.'],
  }),

  // ---- Trends ----
  weightChart: ({ athlete: a }: Ctx) => ({
    title: 'Weight and the Gravity Well',
    what: a.gravityWell.highKg > 0 ? `Your weight and its 7-day average. The shaded band, ${a.gravityWell.lowKg} to ${a.gravityWell.highKg} kg, is where progress tends to stall.` : 'Your weight and its 7-day average.',
    why: 'Daily weight jumps around with water and food. Judge the average line, not a single morning.',
  }),
  compositionChart: ({ athlete: a }: Ctx) => ({
    title: 'Body composition and hydration',
    what: 'Body fat, lean mass (everything that is not fat) and body water over time.',
    why: `Scales estimate lean mass through body water. Below ${a.hydration.alertBelowPct}% water they can show a loss that is not real.`,
  }),
  recoveryChart: () => ({
    title: 'HRV, sleep and training',
    what: 'Recovery and training side by side, with your average HRV the morning after low, medium and high days.',
    why: 'It shows what your body actually tolerates. A link between two lines does not prove one caused the other.',
  }),
  calibration: () => ({
    title: 'Hume and BioAge difference',
    what: 'How far apart your two scales read when used within a day of each other. A plus figure means Hume reads higher.',
    why: 'Knowing the gap stops you mistaking a change of scale for a change in you.',
  }),
  reference: () => ({
    title: 'Reference and history',
    what: 'Background notes that explain the rules, plus your own history if you have imported your private profile.',
  }),

  // ---- Biology ----
  foods: () => ({
    title: 'Food guide',
    what: 'Foods sorted by how well they suit you: red to leave out, amber to limit, watchlist to keep an eye on, green as your staples.',
    how: ['Search before eating something unfamiliar.', 'A food that is not listed has not been tested. It is not automatically safe.', 'This is not an allergy test.'],
  }),
  neat: () => ({
    title: 'NEAT',
    what: 'Non-exercise activity thermogenesis: the energy you use moving about when you are not training. Walking, standing, housework, fidgeting.',
    why: 'It differs a lot between a desk job and a day on your feet, so it can matter as much as a workout.',
  }),
  notes: () => ({
    title: 'Reference notes',
    what: 'The background findings and the rule each one led to. Search by name or keyword.',
  }),
  labs: () => ({
    title: 'Blood work',
    what: 'Results grouped by laboratory, each shown against that laboratory\'s own reference range.',
    why: 'Different laboratories use different ranges, so results are never put on one shared scale.',
    how: ['Add new results with "Add New Blood Panel".', 'Discuss anything outside its range with a doctor.'],
  }),

  // ---- Plan ----
  backups: () => ({
    title: 'Backup and restore',
    what: 'Your records exist only on this device. A backup is your safety copy.',
    how: ['Full backup (JSON): everything, and can be restored.', 'Daily logs (CSV): for a spreadsheet.', 'Back up weekly and keep the file somewhere else.'],
  }),
  scheduler: () => ({
    title: 'Deload and diet-break scheduler',
    what: 'When the easy training weeks and the pauses from dieting happen. Move or add them around holidays, matches or a rough patch.',
  }),
  schedule: () => ({
    title: '14-day schedule',
    what: 'The repeating two-week pattern: what you train, how hard and how you eat each day.',
    why: 'The app warns you if hard days sit next to each other or a fast lands on a training day.',
  }),
  sessions: () => ({
    title: 'Sessions and prehab',
    what: 'The exercises inside each session, and the kinder swap used when something is sore.',
  }),
  matrix: () => ({
    title: 'Supplement matrix',
    what: 'Which supplements appear, at what dose, on which kinds of day. It drives the tick list on Log.',
  }),
  rehab: () => ({
    title: 'Protect sore joints',
    what: 'Temporary protection for a sore joint. Exercises that lean on it are swapped for steadier ones, or marked to go easy.',
    how: ['Switch off again once it has settled.', 'Pain that is sharp, worsening or lasting needs a physiotherapist.'],
  }),
  profile: () => ({
    title: 'Profile and targets',
    what: 'The numbers the app measures you against: starting weight, phase target and final goals.',
  }),
  rules: () => ({
    title: 'Rules and thresholds',
    what: 'The limits behind the readiness light, the typo checks, fasting, protein and timings. Change them only if you mean to change the advice you get.',
  }),
  foodList: () => ({
    title: 'Food list',
    what: 'Add, remove or rescore foods in the guide. A score of 30 or more is red, 24 to 29 amber, 16 to 23 watchlist, 0 green.',
  }),
  advanced: () => ({
    title: 'Advanced settings',
    what: 'Check for updates fetches and installs a newer version straight away. Below it, every setting as raw text (JSON): a change that would break the app is refused.',
  }),
  changelog: () => ({
    title: 'Change log',
    what: 'What each version changed, newest first. Every item has a code, such as APX-27.1, to quote when something needs fixing.',
  }),
} satisfies Record<string, (ctx: Ctx) => Help>;

export type HelpKey = keyof typeof entries;
export const help = (key: HelpKey, ctx: Ctx): Help => entries[key](ctx);
