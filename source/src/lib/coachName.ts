import { GUIDES } from '../components/art/Guide';
import { aiCoach } from './coach';
import { prefs } from './prefs';

/** The virtual coach goes by the name of the person's AI coach, or of the training buddy they picked. */
export const coachName = () => aiCoach()?.name ?? GUIDES[prefs.guide()].name;
