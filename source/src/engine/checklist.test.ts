import { describe, expect, it } from 'vitest';
import { checklist, showAgain, type Facts } from './checklist';

const none: Facts = { hasGoal: false, hasStepGoal: false, synced: false, reminders: false, lock: false, chimes: false, food: false, photo: false, backup: false };

describe('set-up checklist', () => {
  it('ticks what has been done', () => {
    const list = checklist({ ...none, food: true });
    expect(list.filter((i) => i.done).map((i) => i.id)).toEqual(['food']);
  });

  it('stays away after being dismissed, until the fifth opening', () => {
    expect(showAgain(1, null)).toBe(true);
    expect(showAgain(12, 8)).toBe(false);
    expect(showAgain(13, 8)).toBe(true);
  });
});
