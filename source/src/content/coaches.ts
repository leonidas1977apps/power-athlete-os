/** The AI coaches of the Enhanced journey. Their faces are generated pictures, not real people. */
export interface AiCoach { id: string; name: string; sex: 'female' | 'male' }

export const COACHES: AiCoach[] = [
  { id: 'ava', name: 'Ava', sex: 'female' },
  { id: 'mia', name: 'Mia', sex: 'female' },
  { id: 'isla', name: 'Isla', sex: 'female' },
  { id: 'zara', name: 'Zara', sex: 'female' },
  { id: 'marcus', name: 'Marcus', sex: 'male' },
  { id: 'kai', name: 'Kai', sex: 'male' },
  { id: 'luca', name: 'Luca', sex: 'male' },
  { id: 'finn', name: 'Finn', sex: 'male' },
];

/** Mia speaks the intro, so she is the coach until another is picked. */
export const HOST = COACHES[1];
export const portrait = (c: AiCoach) => `./coaches/${c.id}.jpg`;
/** Cropped close, for the small round pictures. */
export const face = (c: AiCoach) => `./coaches/${c.id}-face.jpg`;
