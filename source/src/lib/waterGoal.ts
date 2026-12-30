import { recommendedWater } from '../engine/water';
import type { Profile } from '../types';
import { prefs } from './prefs';

/** The goal the person picked, or else the one recommended for them. */
export const waterGoal = (profile?: Profile | null) => prefs.waterGoal() || recommendedWater(profile);
