// Which joints an exercise leans on, and what to do instead when one of them is sore.
import type { AppState, Exercise } from '../types';

export const JOINTS = [
  { key: 'neck', label: 'Neck', side: 'upper', advice: 'Keep the head neutral and skip anything that loads the top of the shoulders.' },
  { key: 'shoulder', label: 'Shoulder', side: 'upper', advice: 'Use a neutral grip (palms facing each other), shorten the range and stay below the point that pinches.' },
  { key: 'elbow', label: 'Elbow', side: 'upper', advice: 'Favour machines and neutral grips, ease the load and do not lock out hard.' },
  { key: 'wrist', label: 'Wrist and hand', side: 'upper', advice: 'Keep wrists straight, use straps or machines and avoid weight resting on a bent wrist.' },
  { key: 'upperBack', label: 'Upper back', side: 'upper', advice: 'Support the chest and keep pulls light and controlled.' },
  { key: 'lowerBack', label: 'Lower back', side: 'lower', advice: 'Support the back, avoid heavy bending and twisting, and keep moving gently.' },
  { key: 'hip', label: 'Hip', side: 'lower', advice: 'Work in a shorter, comfortable range and avoid deep or wide positions.' },
  { key: 'knee', label: 'Knee', side: 'lower', advice: 'No jumping or deep loaded bending. Pushing and pedalling are usually kinder.' },
  { key: 'ankle', label: 'Ankle and Achilles', side: 'lower', advice: 'No jumping or sprinting, and lower slowly only within a comfortable range.' },
  { key: 'foot', label: 'Foot', side: 'lower', advice: 'Choose seated or pedalling work and wear supportive shoes.' },
] as const;

export type Joint = (typeof JOINTS)[number]['key'];
export type Side = 'upper' | 'lower';

const info = (j: string) => JOINTS.find((x) => x.key === j);
export const jointLabel = (j: string) => info(j)?.label ?? j;

/** The sore joints, including those implied by the two older lower and upper switches. */
export function soreOf(state: Pick<AppState, 'sore' | 'rehabLower' | 'rehabUpper'>): Joint[] {
  if (state.sore) return state.sore.filter((j): j is Joint => !!info(j));
  return [...(state.rehabLower ? (['knee', 'ankle'] as const) : []), ...(state.rehabUpper ? (['shoulder', 'elbow'] as const) : [])];
}

/** The state to save for a list of sore joints. The two flags drive conditioning swaps. */
export const sorePatch = (sore: Joint[]) => ({
  sore,
  rehabLower: sore.some((j) => info(j)?.side === 'lower'),
  rehabUpper: sore.some((j) => info(j)?.side === 'upper'),
});

interface Pattern { match: RegExp; joints: Joint[]; swaps?: Partial<Record<Joint, string>> }

// First match wins, so the more particular names come first.
const PATTERNS: Pattern[] = [
  { match: /leg press/i, joints: ['knee', 'hip', 'lowerBack', 'foot'], swaps: { lowerBack: 'Leg extension and hamstring curl, seated' } },
  { match: /calf/i, joints: ['ankle', 'foot'], swaps: { foot: 'Skip today: rest the foot' } },
  { match: /leg extension|hamstring curl|leg curl/i, joints: ['knee'] },
  { match: /squat|lunge|step[- ]?up|jump|sled/i, joints: ['knee', 'hip', 'ankle', 'foot', 'lowerBack'], swaps: { lowerBack: 'Supported leg press, light to moderate', hip: 'Leg extension, comfortable range' } },
  { match: /deadlift|good morning|pull[- ]?through|swing/i, joints: ['lowerBack', 'hip'], swaps: { lowerBack: 'Seated hamstring curl', hip: 'Seated hamstring curl' } },
  { match: /hip thrust|bridge/i, joints: ['hip', 'lowerBack'], swaps: { lowerBack: 'Bodyweight glute bridge, small range', hip: 'Bodyweight glute bridge, small range' } },
  { match: /adductor|abductor/i, joints: ['hip'], swaps: { hip: 'Skip today, or very light in a narrow range' } },
  { match: /pallof|plank|crunch|carry|twist/i, joints: ['lowerBack'], swaps: { lowerBack: 'Dead bug, slow and supported' } },
  { match: /external rotation|pull[- ]?apart|face pull/i, joints: ['shoulder', 'neck'], swaps: { neck: 'Skip today' } },
  { match: /pulldown|pull[- ]?up|chin[- ]?up/i, joints: ['shoulder', 'elbow', 'wrist', 'neck'], swaps: { shoulder: 'Neutral-grip cable row', elbow: 'Straight-arm cable pulldown, light', wrist: 'Machine pulldown with straps', neck: 'Chest-supported row' } },
  // Raises and flys keep their own movement on a machine, so a pull never turns into a push.
  { match: /(rear|reverse).*(fly|delt)/i, joints: ['shoulder', 'neck', 'elbow', 'wrist', 'upperBack'], swaps: { neck: 'Skip today: nothing overhead', upperBack: 'Light band pull, chest supported', wrist: 'Reverse pec deck, forearms on the pads' } },
  { match: /lateral raise/i, joints: ['shoulder', 'neck', 'elbow', 'wrist', 'upperBack'], swaps: { neck: 'Skip today: nothing overhead', wrist: 'Machine lateral raise, pads on the forearms' } },
  { match: /\bfly/i, joints: ['shoulder', 'elbow', 'wrist'], swaps: { wrist: 'Pec deck, forearms on the pads' } },
  { match: /shoulder press|overhead|delt/i, joints: ['shoulder', 'neck', 'elbow', 'wrist', 'upperBack'], swaps: { neck: 'Skip today: nothing overhead', upperBack: 'Machine chest press, light', wrist: 'Machine press with straight wrists' } },
  { match: /\brow/i, joints: ['elbow', 'shoulder', 'upperBack', 'wrist'], swaps: { upperBack: 'Light band pull, chest supported', wrist: 'Machine row with straps' } },
  { match: /press|push[- ]?up|\bdip/i, joints: ['shoulder', 'elbow', 'wrist'], swaps: { wrist: 'Machine press with straight wrists' } },
  { match: /curl|extension|pushdown|tricep|bicep/i, joints: ['elbow', 'wrist'], swaps: { elbow: 'Skip today, or very light', wrist: 'Cable work with a soft strap, light' } },
];

const BY_REGION: Record<Exercise['region'], Joint[]> = {
  lower: ['hip', 'knee', 'ankle', 'foot', 'lowerBack'],
  upper: ['neck', 'shoulder', 'elbow', 'wrist', 'upperBack'],
  core: ['lowerBack'],
};

/** What a sore joint means for one exercise: a swap if there is one, otherwise a note to go easy. */
export function adapt(e: Exercise, sore: Joint[]): { swappedFor?: string; caution?: string } {
  const pattern = PATTERNS.find((p) => p.match.test(e.name));
  const hits = sore.filter((j) => (pattern?.joints ?? BY_REGION[e.region]).includes(j));
  if (!hits.length) return {};
  // The session's own substitute was written for knee, Achilles, shoulder and elbow flare-ups on that side.
  const own = hits.find((j) => info(j)!.side === e.region && !['lowerBack', 'neck', 'upperBack'].includes(j));
  const swappedFor = hits.map((j) => pattern?.swaps?.[j]).find(Boolean) ?? (own ? e.sub : undefined);
  return swappedFor ? { swappedFor } : { caution: `Go easy: ${hits.map((j) => jointLabel(j).toLowerCase()).join(', ')}` };
}
