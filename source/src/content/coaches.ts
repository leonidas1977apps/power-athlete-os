/** The AI coaches of the Enhanced journey. Their faces are generated pictures, not real people. */
export interface AiCoach { id: string; name: string; sex: 'female' | 'male'; role: string; bio: string; loves: string }

/** The backgrounds and hobbies are invented, and the app says so where they are shown. */
export const COACHES: AiCoach[] = [
  { id: 'ava', name: 'Ava', sex: 'female', role: 'Sprint and power', bio: 'Ran the 200 m at county level, then moved into strength coaching. Big on warming up properly and leaving a rep in the tank.', loves: 'Track nights, dance classes, Sunday batch cooking' },
  { id: 'mia', name: 'Mia', sex: 'female', role: 'Mobility and recovery', bio: 'A former gymnast who came to coaching through her own back trouble. She treats sleep and easy days as part of the plan.', loves: 'Bouldering, yoga, early swims' },
  { id: 'isla', name: 'Isla', sex: 'female', role: 'Endurance', bio: 'Grew up by the sea and took up triathlon after her first charity swim. Patient, steady and fond of a long game.', loves: 'Cold-water swimming, trail running, baking oat bars' },
  { id: 'zara', name: 'Zara', sex: 'female', role: 'Strength and habits', bio: 'Played five-a-side for years before finding barbells. She likes small habits that still happen on a bad week.', loves: 'Weightlifting, padel, hill walks with her dog' },
  { id: 'marcus', name: 'Marcus', sex: 'male', role: 'Athletic strength', bio: 'A rugby winger until a knee injury taught him to train with more thought. Direct, upbeat and careful with joints.', loves: 'Sled work, basketball, cooking jollof for friends' },
  { id: 'kai', name: 'Kai', sex: 'male', role: 'Conditioning', bio: 'Studied sport science after years of martial arts. Enjoys the numbers, and explaining what they do and do not mean.', loves: 'Jiu-jitsu, cycling, rowing intervals' },
  { id: 'luca', name: 'Luca', sex: 'male', role: 'Food and fuel', bio: 'Worked in kitchens before coaching, so his advice starts with what you would actually enjoy eating.', loves: 'Five-a-side, open-water paddling, markets' },
  { id: 'finn', name: 'Finn', sex: 'male', role: 'Beginners and comebacks', bio: 'Took up running at thirty to get some headspace, and never forgot how hard the first weeks felt.', loves: 'Parkrun, gardening, kettlebells' },
];

/** Zara speaks the intro, so she is the coach until another is picked. */
export const HOST = COACHES[3];
export const portrait = (c: AiCoach) => `./coaches/${c.id}.jpg`;
/** Cropped close, for the small round pictures. */
export const face = (c: AiCoach) => `./coaches/${c.id}-face.jpg`;
