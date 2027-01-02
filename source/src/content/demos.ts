// The moving demonstrations in public/ex (see SOURCE.txt there), which exercise names they show, and a short cue for each.
// Names must match exactly once tidied: a near miss would show someone the wrong movement.
export interface Demo { id: string; muscle: string; cue: string; names: string[] }

export const DEMOS: Demo[] = [
  { id: 'machine-chest-press', muscle: 'Chest', names: ['neutral grip machine press', 'machine chest press', 'neutral grip machine chest press'], cue: 'Shoulder blades back against the pad. Press without locking the elbows, then return slowly.' },
  { id: 'incline-dumbbell-press', muscle: 'Chest', names: ['incline dumbbell press'], cue: 'Feet planted, wrists straight. Press up and slightly together, then lower to chest level.' },
  { id: 'cable-crossover', muscle: 'Chest', names: ['cable fly'], cue: 'Keep a soft bend in the elbows. Bring the hands together in a wide arc and return under control.' },
  { id: 'push-up', muscle: 'Chest', names: ['push up', 'press up'], cue: 'Body in one line from head to heels. Lower your chest between your hands, then push the floor away.' },
  { id: 'incline-dumbbell-row', muscle: 'Back', names: ['chest supported row'], cue: 'Chest stays on the bench. Draw the elbows back towards your hips and lower slowly.' },
  { id: 'v-bar-lat-pulldown', muscle: 'Back', names: ['neutral grip lat pulldown'], cue: 'Sit tall and pull the handle to your upper chest, elbows down. Let it rise slowly.' },
  { id: 'wide-grip-lat-pulldown', muscle: 'Back', names: ['machine pulldown with straps', 'lat pulldown'], cue: 'Pull the bar to your upper chest, leading with the elbows. No swinging.' },
  { id: 'seated-cable-row', muscle: 'Back', names: ['neutral grip cable row', 'seated cable row', 'neutral grip seated cable row'], cue: 'Tall back. Pull to your stomach and squeeze the shoulder blades, then reach forward under control.' },
  { id: 'seated-dumbbell-shoulder-press', muscle: 'Shoulders', names: ['seated dumbbell shoulder press'], cue: 'Back supported, ribs down. Press overhead and lower to about ear height.' },
  { id: 'cable-lateral-raise', muscle: 'Shoulders', names: ['cable lateral raise'], cue: 'Lead with the elbow, stop at shoulder height and lower slowly.' },
  { id: 'cable-rear-delt-fly', muscle: 'Shoulders', names: ['rear delt fly'], cue: 'Open the arms wide with a soft elbow. Move from the shoulder, not the lower back.' },
  { id: 'cable-external-rotation', muscle: 'Shoulders', names: ['cable external rotation'], cue: 'Elbow against your side, bent to a right angle. Rotate the forearm outwards with a light weight, then return slowly.' },
  { id: 'band-pull-apart', muscle: 'Shoulders', names: ['band pull apart'], cue: 'Arms straight at chest height. Pull the band apart without shrugging.' },
  { id: 'leg-press', muscle: 'Legs', names: ['supported leg press', 'leg press'], cue: 'Lower until the knees are comfortably bent, hips on the seat. Press without locking the knees.' },
  { id: 'leg-extension', muscle: 'Legs', names: ['leg extension'], cue: 'Line your knees up with the pivot. Straighten smoothly and lower slowly, in a pain-free range.' },
  { id: 'seated-leg-curl', muscle: 'Legs', names: ['hamstring curl', 'seated hamstring curl', 'seated leg curl', 'seated curl'], cue: 'Hips back in the seat. Pull the heels under you, then let them rise slowly.' },
  { id: 'barbell-romanian-deadlift', muscle: 'Legs', names: ['romanian deadlift'], cue: 'Soft knees, flat back. Push the hips back until you feel the hamstrings, then stand tall.' },
  { id: 'barbell-hip-thrust', muscle: 'Glutes', names: ['hip thrust'], cue: 'Chin tucked, ribs down. Drive through the heels until the hips are level, pause and lower.' },
  { id: 'glute-bridge', muscle: 'Glutes', names: ['glute bridge', 'bodyweight glute bridge'], cue: 'Feet flat, lift the hips by squeezing your glutes, without arching your back.' },
  { id: 'hip-adduction-machine', muscle: 'Legs', names: ['adductor machine'], cue: 'Sit back and bring the pads together smoothly. Only open as wide as is comfortable.' },
  { id: 'dumbbell-reverse-lunge', muscle: 'Legs', names: ['reverse lunge'], cue: 'Step back and lower straight down, front foot flat. Drive up through the front heel.' },
  { id: 'bodyweight-squat', muscle: 'Legs', names: ['tempo squat', 'bodyweight squat'], cue: 'Sit down between your heels, chest up. For tempo squats: three down, one pause, one up.' },
  { id: 'goblet-squat', muscle: 'Legs', names: ['goblet squat'], cue: 'Hold the weight at your chest, sit between your heels and stand tall.' },
  { id: 'standing-calf-raise-machine', muscle: 'Calves', names: ['concentric dominant calf raise', 'standing calf raise'], cue: 'Rise as high as you can, pause, and take your time on the way down.' },
  { id: 'seated-calf-raise', muscle: 'Calves', names: ['seated calf raise'], cue: 'Pads just above the knees. Lift the heels fully and lower slowly.' },
  { id: 'pallof-press', muscle: 'Core', names: ['pallof press'], cue: 'Stand side on. Press the handle straight out and resist the turn, then bring it back.' },
  { id: 'dead-bug', muscle: 'Core', names: ['dead bug'], cue: 'Lower back gently into the floor. Reach opposite arm and leg away slowly.' },
  { id: 'plank', muscle: 'Core', names: ['plank'], cue: 'Forearms down, body in one line. Breathe, and stop before your hips sag.' },
  { id: 'cable-pull-through', muscle: 'Glutes', names: ['cable pull through'], cue: 'Face away from the cable. Push the hips back with a flat back, then squeeze the glutes to stand tall.' },
  { id: 'straight-arm-pulldown', muscle: 'Back', names: ['straight arm cable pulldown', 'straight arm pulldown'], cue: 'Arms almost straight. Sweep the bar down to your thighs from the shoulders, and return slowly.' },
  { id: 'pec-deck-fly', muscle: 'Chest', names: ['pec deck'], cue: 'Back against the pad. Bring the arms together gently and open only as far as is comfortable.' },
  { id: 'reverse-machine-fly', muscle: 'Shoulders', names: ['reverse pec deck'], cue: 'Chest on the pad. Open the arms wide without shrugging, then return slowly.' },
  { id: 'lever-shoulder-press', muscle: 'Shoulders', names: ['machine shoulder press', 'neutral grip machine shoulder press'], cue: 'Back supported, ribs down. Press up in a pain-free range and lower slowly.' },
  { id: 'lever-seated-row', muscle: 'Back', names: ['machine row with straps', 'machine row'], cue: 'Chest tall against the pad. Draw the elbows back, then reach forward under control.' },
  { id: 'incline-push-up', muscle: 'Chest', names: ['incline push up against a worktop', 'incline push up'], cue: 'Hands on a sturdy surface, body in one line. Lower your chest towards it, then push away.' },
];

const tidy = (name: string) => name.toLowerCase().replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/[-\s]+/g, ' ').trim();

export const demoFor = (name: string): Demo | undefined => DEMOS.find((d) => d.names.includes(tidy(name)));
export const clip = (d: Demo) => `./ex/${d.id}-540.mp4`;
export const still = (d: Demo) => `./ex/${d.id}.webp`;
