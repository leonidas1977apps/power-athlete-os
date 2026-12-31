import { describe, expect, it } from 'vitest';
import { greeting } from './greeting';

describe('greeting on Today', () => {
  it('follows the time of day', () => {
    expect([4, 5, 11, 12, 17, 18, 23, 0].map((h) => greeting(h, 'Sam'))).toEqual(['Evening, Sam', 'Morning, Sam', 'Morning, Sam', 'Afternoon, Sam', 'Afternoon, Sam', 'Evening, Sam', 'Evening, Sam', 'Evening, Sam']);
  });

  it('still reads well without a name', () => {
    expect(greeting(9, '  ')).toBe('Good morning');
  });
});
