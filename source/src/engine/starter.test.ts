import { describe, expect, it } from 'vitest';
import seed from '../seed/protocol.json';
import type { AppState, Profile, Protocol } from '../types';
import { planRange } from './plan';
import { starterReason } from './starter';

const protocol = { ...(seed as unknown as Protocol), rehab: { ...seed.rehab, reminders: ['Sauna'] } };
const base: Profile = { sex: 'female', age: 34, heightCm: 168, weightKg: 70, goal: 'fitness', pace: 0.5, dayJob: 'seated', sessions: 4, minutes: 45, experience: 'regular', eating: 'open', allergens: [], health: [], bedtime: '23:00' };
const state = (profile: Profile): AppState => ({ profile, programmeStart: '2026-12-28', rehabLower: true, rehabUpper: false, sore: ['knee', 'wrist'], dietBreaks: [], triggered: [], extraDeloadWeeks: [], activeFast: null, lastFast: null, lastBackup: null });
const month = (p: Partial<Profile>) => planRange('2026-12-28', 28, { state: state({ ...base, ...p }), protocol });

describe('starter plan', () => {
  it('is for pregnancy, under-18s and new starters of 65 or over', () => {
    expect(starterReason({ ...base, health: ['pregnant'] })).toBe('pregnant');
    expect(starterReason({ ...base, age: 16 })).toBe('under18');
    expect(starterReason({ ...base, age: 65, experience: 'new' })).toBe('older');
    expect(starterReason({ ...base, age: 65 })).toBeNull();
    expect(starterReason({ ...base, experience: 'new' })).toBe('new');
    expect(starterReason(base)).toBeNull();
  });
  it('never hands them a main-programme exercise, a heavy day or a sauna', () => {
    const main = new Set(Object.values(protocol.sessions).flatMap((s) => s.exercises.map((e) => e.name)));
    for (const profile of [{ health: ['pregnant'] }, { age: 16 }, { age: 70, experience: 'new' as const }]) {
      for (const day of month(profile)) {
        expect(day.intensity).not.toBe('H');
        expect(day.exercises.some((e) => main.has(e.name) || e.swappedFor)).toBe(false);
        expect(`${day.session.title} ${day.session.summary}`).not.toMatch(/sled|Assault|padel|BLAZE|swapped/i);
        if (profile.age !== 70) expect(day.notes.join(' ')).not.toMatch(/sauna|RIR/i);
      }
    }
  });
  it('leaves everyone else on the main programme, with their own recovery routine', () => {
    const days = month({});
    expect(days.some((d) => d.exercises.some((e) => e.name === 'Leg Press'))).toBe(true);
    expect(days.some((d) => d.notes.join(' ').includes('Sauna'))).toBe(true);
  });
});
