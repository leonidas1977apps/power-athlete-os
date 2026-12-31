import { describe, expect, it } from 'vitest';
import { DEFAULTS, beforeBed, reminders, windDown } from './reminders';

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
  it('times things before bed, past midnight too', () => {
    expect(beforeBed('23:00', 60)).toBe('22:00');
    expect(beforeBed('00:30', 120)).toBe('22:30');
  });
  it('stops water nudges after the last drink', () => {
    const on = { ...DEFAULTS, water: { on: true, from: '08:00', to: '20:00', every: 4 }, drinks: { on: true, times: ['15:00'] } };
    expect(reminders(on).map((r) => `${r.kind} ${r.time}`)).toEqual(['water 08:00', 'water 12:00', 'drinks 15:00']);
  });
});
