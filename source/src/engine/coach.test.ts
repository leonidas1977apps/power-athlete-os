import { describe, expect, it } from 'vitest';
import { trainingAdvice, type AdviceInput } from './coach';

const base: AdviceInput = { goal: 'strength', age: 30, charge: 85, level: 'green', deload: false, yesterdayHigh: false, starter: null, caution: false };
const focus = (p: Partial<AdviceInput>) => trainingAdvice({ ...base, ...p }).focus;

describe('training advice', () => {
  it('follows the goal when fresh', () => {
    expect([focus({}), focus({ goal: 'muscle' }), focus({ goal: 'endurance' }), focus({ goal: 'health' })]).toEqual(['heavy', 'volume', 'intervals', 'cardio']);
  });
  it('holds back when the tank is low', () => {
    expect(focus({ charge: 60 })).toBe('volume');
    expect(focus({ charge: 40 })).toBe('easy');
    expect(focus({ charge: 10 })).toBe('recover');
    expect(focus({ level: 'red' })).toBe('recover');
    expect(focus({ yesterdayHigh: true })).toBe('volume');
  });
  it('never pushes the people who should not be pushed', () => {
    expect(focus({ starter: 'pregnant' })).toBe('gentle');
    expect(focus({ goal: 'endurance', caution: true })).toBe('cardio');
    expect(focus({ deload: true })).toBe('deload');
  });
});
