import { GUIDES } from '../components/art/Guide';
import { prefs } from './prefs';

/** The virtual coach goes by the name of the training buddy the person picked. */
export const coachName = () => GUIDES[prefs.guide()].name;
