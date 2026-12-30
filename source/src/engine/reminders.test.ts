import { describe, expect, it } from 'vitest';
import { DEFAULTS, reminders, windDown } from './reminders';

describe('reminders', () => {
  it('sends nothing until switched on', () => expect(reminders(DEFAULTS)).toEqual([]));
  it('includes sleep at the chosen time', () => {
    expect(reminders({ ...DEFAULTS, sleep: { on: true, times: ['21:45'] } }).map((r) => [r.kind, r.time])).toEqual([['sleep', '21:45']]);
  });
  it('suggests half an hour before bedtime', () => {
    expect(windDown('22:30')).toBe('22:00');
    expect(windDown('00:15')).toBe('23:45');
    expect(windDown()).toBe('22:00');
  });
});
