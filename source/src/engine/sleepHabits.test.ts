import { describe, expect, it } from 'vitest';
import { sleepAdvice } from './sleepHabits';

describe('sleep advice', () => {
  it('says nothing without answers or problems', () => {
    expect(sleepAdvice()).toEqual([]);
    expect(sleepAdvice({ latency: 'quick', wakes: 0, back: 'easily' })).toEqual([]);
  });
  it('covers screens for slow sleepers and drinks for night wakers', () => {
    expect(sleepAdvice({ latency: 'some' }).join()).toContain('screens');
    expect(sleepAdvice({ wakes: 1 }).join()).toContain('last drink');
    expect(sleepAdvice({ wakes: 1 }).join()).not.toContain('GP');
  });
  it('points to a GP when it is frequent or lasting', () => {
    expect(sleepAdvice({ wakes: 2 }).join()).toContain('GP');
    expect(sleepAdvice({ back: 'rarely' }).join()).toContain('GP');
  });
});
