import { describe, expect, it } from 'vitest';
import { sampleMonth, type Pattern } from './sample';
import { metrics, localNextSteps } from './report';

/** The same "random" numbers every run. */
const seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const month = (pattern: Pattern) => {
  const { daily, scans } = sampleMonth({ pattern, today: '2026-12-30', waterGoal: 2500, random: seeded() });
  return { daily, scans, m: metrics({ daily, scans, waterGoal: 2500 }, '2026-11-30', '2026-12-29') };
};

describe('sample months', () => {
  it('stops at yesterday and marks everything as sample', () => {
    const { daily, scans } = month('onTrack');
    expect(daily.every((d) => d.sample && d.date >= '2026-11-30' && d.date <= '2026-12-29')).toBe(true);
    expect(scans.every((s) => s.sample)).toBe(true);
  });

  it('tells the two patterns apart, with different advice', () => {
    const good = month('onTrack').m;
    const poor = month('offPlan').m;
    expect(good.loggedDays).toBeGreaterThan(poor.loggedDays);
    expect(good.training!.trainingDays).toBeGreaterThan(poor.training!.trainingDays);
    expect(good.water!.goalDays).toBeGreaterThan(poor.water!.goalDays);
    expect(good.sleep!.averageMin).toBeGreaterThan(poor.sleep!.averageMin);
    expect(localNextSteps(poor).length).toBeGreaterThan(1);
    expect(localNextSteps(poor)).not.toEqual(localNextSteps(good));
  });
});
