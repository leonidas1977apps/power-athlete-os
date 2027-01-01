import { COACHES, HOST, type AiCoach } from '../content/coaches';
import { prefs } from './prefs';

/** The AI coach in the Enhanced journey; null in Classic, where Maya or Theo are the buddy. */
export const aiCoach = (): AiCoach | null => (prefs.journey() === 'enhanced' ? COACHES.find((c) => c.id === prefs.aiCoach()) ?? HOST : null);
