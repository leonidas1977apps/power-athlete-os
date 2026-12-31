// A gentle plan for people who should not start on the main programme. General activity ideas, not clinical advice.
import type { Exercise, Profile, Session, SessionKey } from '../types';

export type StarterReason = 'pregnant' | 'under18' | 'older' | 'new';

export function starterReason(p?: Profile | null): StarterReason | null {
  if (!p) return null;
  if (p.health.includes('pregnant')) return 'pregnant';
  if (p.age < 18) return 'under18';
  if (p.experience !== 'new') return null;
  return p.age >= 65 ? 'older' : 'new';
}

export const STARTER_NOTES: Record<StarterReason, string> = {
  pregnant: 'Gentle plan for pregnancy and breastfeeding. Check with your midwife or GP before you start. While pregnant, avoid lying flat on your back, overheating and anything you could fall from. Stop and get help for bleeding, pain, dizziness or breathlessness at rest.',
  under18: 'Starter plan for under-18s. Learn each movement with a coach or trusted adult before adding any weight.',
  new: 'Starter plan while you learn the movements. When these feel easy, change your training experience under Run setup again in your account.',
  older: 'Starter plan. Check with your GP or a qualified coach before you begin, and hold something sturdy for balance.',
};
export const STARTER_EFFORT = 'Keep it comfortable: stop each set while you could still do three or more, and breathe steadily.';

const move = (name: string, reps: string, region: Exercise['region'], sets = 2): Exercise => ({ name, sets, reps, region });
const STRENGTH: Record<'A' | 'B', Session> = {
  A: {
    title: 'Starter strength A', kind: 'lift', summary: 'Whole body, light and controlled.',
    exercises: [move('Sit to stand from a chair', '8 to 10', 'lower'), move('Wall push-up', '8 to 10', 'upper'), move('Seated band row', '10 to 12', 'upper'), move('Supported calf raise', '10', 'lower'), move('Standing band press-out', '8 each side', 'core')],
  },
  B: {
    title: 'Starter strength B', kind: 'lift', summary: 'Whole body with a little balance work.',
    exercises: [move('Low step-up holding a rail', '6 each side', 'lower'), move('Incline push-up against a worktop', '6 to 10', 'upper'), move('Band pull-apart', '12', 'upper'), move('Supported side leg raise', '10 each side', 'lower'), move('Bird dog on hands and knees', '6 each side', 'core'), move('Heel-to-toe walk beside a wall', '10 steps', 'lower')],
  },
};
const WALK: Session = { title: 'Easy walk or gentle bike', kind: 'aerobic', summary: '20 to 30 minutes at a pace where you can still hold a conversation.', exercises: [] };
export const STARTER_SESSIONS = [STRENGTH.A, STRENGTH.B];

/** The gentle stand-in for a session on the main programme. Rest stays rest. */
export function starterSession(key: SessionKey, session: Session): Session {
  if (session.kind === 'rest') return session;
  return session.kind === 'lift' ? STRENGTH[key === 'B' ? 'B' : 'A'] : WALK;
}
