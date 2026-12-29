# Simulated user testing, first wave (29 December 2026)

**These participants were AI personas, not real people.** Each was given screenshots of the build and a set of tasks. Nothing was tapped, so treat the findings as expert guesses to check with real users.

## Participants and what each found

| Participant | Main insights | Liked |
| --- | --- | --- |
| Priya, 31, new to exercise, losing weight | Body fat and lean mass targets she never chose were alarming. App feels built for someone else (scan devices, supplements). Weight progress unreadable. Food and training compete with athlete measures. Food guide screen was a dead end. | Food preview shows the effect with no judgement. |
| Marcus, 44, lifts and plays padel | No quick way to repeat a meal. No way to set his own calorie figure. Jargon and device names everywhere. Food buried under the morning check-in. Empty charts. | The target shows how it was worked out. |
| Gillian, 62, walking and Pilates | Logging assumes gadgets and knowledge she lacks. No way to log food without knowing its numbers. Jargon. Small, faint text. Trends and Biology baffling. | Sees the effect before saving. |
| Dan, 38, night nurse, colour-blind | Caffeine advice broke for day sleepers. Day rolls over at midnight mid-shift. Someone else's targets showing. Training gets buried. | Food preview. Food guide chips have shapes as well as colours. |
| Aisha, 36, two children | No 20-minute option. No quick food entry. Training buried under numbers and jargon. Gadget fields before food. | Clear preview with an obvious Cancel. |
| Dr Rao (simulated sports dietitian) | Calorie arithmetic correct. Unentered body targets were the biggest risk of harm. Protein target high. A single exact figure invites over-precision. Caffeine limit wrong for pregnancy. | |

## Changed in response

- No body targets ship with the app. New users see none until they set them; a newer build never rewrites anyone's stored targets.
- "Athlete tracking" (scan devices, body composition, Lumen, supplements, meal order) is off for new users and can be switched on under Plan. Existing users keep it on.
- Food diary is first on Log. Recent foods can be added again in two taps. Rough meal sizes for when numbers are unknown. Today / Yesterday buttons.
- A single weight box for people without scan devices.
- Today shows food, then training. Training has an "Only 20 minutes?" option. Plainer names: "Eating today", "Week 1", "Easy".
- Your own calorie target, with a safe minimum. Protein for fat loss lowered to 1.6 g per kg unless experienced. "Within about 100 kcal is on target."
- A neutral one-line verdict when previewing food.
- Caffeine works for day sleepers, and the day starts when they go to sleep. 200 mg limit in pregnancy.
- Empty charts are hidden. Larger text option. Light and dark themes.

## Raised but not done yet

- Search foods by name (needs another online lookup).
- Meal times on food entries.
- Choose more than one goal; more sore areas (hip, back); say which sport a session is.
- A shorter setup, and a plainer product name for people who are not athletes.
