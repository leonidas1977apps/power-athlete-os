import { describe, expect, it } from 'vitest';
import { catchUp, eatingStatus, eatingWindow, toClock, windowPrompts } from './eating';
import type { EatingTimes, Nutrition } from '../types';

const six = () => '18:6' as Nutrition;
const times = (more: Partial<EatingTimes> = {}): EatingTimes => ({ usual: '12:00', days: {}, log: {}, ...more });
const show = (w: ReturnType<typeof eatingWindow>) => w && [toClock(w.open), toClock(w.close)];
// 2027-01-01 is a Friday.
const friday = '2027-01-01';
const saturday = '2027-01-02';

describe('eating window', () => {
  it('follows the usual time', () => expect(show(eatingWindow(friday, six, times()))).toEqual(['12:00', '18:00']));
  it('moves the next opening after a planned late night, keeping the fast length', () => {
    const t = times({ days: { 4: { last: '22:00' } } });
    expect(show(eatingWindow(friday, six, t))).toEqual(['12:00', '22:00']);
    expect(show(eatingWindow(saturday, six, t))).toEqual(['16:00', '21:00']);
    expect(show(eatingWindow('2027-01-03', six, t))).toEqual(['15:00', '20:00']);
  });
  it('goes by what actually happened, including after midnight', () => {
    expect(show(eatingWindow(saturday, six, times({ log: { [friday]: { done: '00:30' } } })))).toEqual(['16:00', '21:00']);
  });
  it('lets someone keep their usual time instead', () => {
    expect(show(eatingWindow(saturday, six, times({ log: { [friday]: { done: '22:00' }, [saturday]: { first: '12:00' } } })))).toEqual(['12:00', '18:00']);
  });
  it('has none on a day off', () => expect(eatingWindow(saturday, six, times({ days: { 5: { off: true } } }))).toBeNull());
  it('eases back by an hour a day after starting early', () => {
    const t = times({ log: { [friday]: { first: '09:00' } } });
    expect(show(eatingWindow(friday, six, t))).toEqual(['09:00', '15:00']);
    expect(show(eatingWindow(saturday, six, t))).toEqual(['10:00', '16:00']);
    expect(show(eatingWindow('2027-01-03', six, t))).toEqual(['11:00', '17:00']);
    expect(show(eatingWindow('2027-01-04', six, t))).toEqual(['12:00', '18:00']);
  });
  it('opens early after a fast started early, then eases back', () => {
    const t = times({ log: { [friday]: { done: '16:00' } } });
    expect(show(eatingWindow(saturday, six, t))).toEqual(['10:00', '16:00']);
    expect(show(eatingWindow('2027-01-03', six, t))).toEqual(['11:00', '17:00']);
  });
  it('eases back after a late finish rather than jumping', () => {
    const t = times({ log: { [friday]: { done: '23:00' } } });
    expect(show(eatingWindow(saturday, six, t))).toEqual(['16:00', '21:00']);
    expect(show(eatingWindow('2027-01-03', six, t))).toEqual(['15:00', '20:00']);
    expect(show(eatingWindow('2027-01-04', six, t))).toEqual(['14:00', '19:00']);
    expect(show(eatingWindow('2027-01-07', six, t))).toEqual(['12:00', '18:00']);
  });
  it('leaves six hours after a late night on 16:8, and still gets back', () => {
    const eight = () => '16:8' as Nutrition;
    const plan = catchUp(friday, eight, times(), { done: '01:00' });
    expect(plan.days.every((d) => d.close - d.open >= 360)).toBe(true);
    expect(plan.backOn).toBeDefined();
  });
  it('never opens more than four hours late, however late the last meal', () => {
    const plan = catchUp(friday, six, times(), { done: '03:00' });
    expect(plan.days.map((d) => toClock(d.open))).toEqual(['16:00', '15:00', '14:00', '13:00']);
    expect(plan.backOn).toBe('2027-01-06');
    expect(show(plan.today)).toEqual(['12:00', '18:00']);
  });
  it('lays out the days until the usual times return', () => {
    const plan = catchUp(friday, six, times(), { first: '09:00' });
    expect(plan.days.map((d) => toClock(d.open))).toEqual(['10:00', '11:00']);
    expect(plan.backOn).toBe('2027-01-04');
  });
  it('has nothing to catch up when nothing moves', () => {
    expect(catchUp(friday, six, times(), { done: '18:00' })).toMatchObject({ days: [], backOn: saturday });
  });
  it('knows where the day stands', () => {
    const w = eatingWindow(friday, six, times())!;
    expect(eatingStatus(600, w)).toBe('before');
    expect(eatingStatus(600, w, { ate: '09:30' })).toBe('eating');
    expect(eatingStatus(800, w, { done: '13:00' })).toBe('closed');
  });
  it('gives three prompts', () => expect(windowPrompts(eatingWindow(friday, six, times())).map((p) => p.time)).toEqual(['12:00', '17:30', '18:00']));
});
