import { describe, expect, it } from 'vitest';
import { metrics, range } from './report';
import { available, parseAnalysis, payload, prompt } from './reportPrompt';
import { calendarFile, DEFAULTS, due, reminders } from './reminders';
import { progress, streak } from './water';
import type { Daily } from '../types';

const daily: Daily[] = [
  { date: '2026-12-28', water: 2600, sleepMin: 420, mood: 2, journal: 'secret words' },
  { date: '2026-12-29', water: 1000, intensity: 'H' },
];

describe('reports', () => {
  it('works out each period', () => {
    expect(range('week', '2026-12-30', '2026-01-01')).toEqual({ from: '2026-12-28', to: '2026-12-30' });
    expect(range('week', '2026-12-30', '2026-01-01', 1)).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(range('month', '2026-12-30', '2026-01-01', 1)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(range('all', '2026-12-30', '2026-03-05')).toEqual({ from: '2026-03-05', to: '2026-12-30' });
  });

  it('adds up, and never sends the journal or mood', () => {
    const m = metrics({ daily, scans: [], waterGoal: 2500 }, '2026-12-28', '2026-12-30');
    expect(m).toMatchObject({ loggedDays: 2, water: { goalDays: 1, averageMl: 1800 }, training: { trainingDays: 1, hardDays: 1 } });
    expect(m.food).toBeUndefined();
    expect(available(m)).toEqual(['water', 'training', 'sleep', 'consistency']);
    expect(JSON.stringify(payload('week', m))).not.toMatch(/secret|mood|journal/);
    expect(prompt('week', m)).toContain('weekly progress report');
  });

  it('gives the model the goal, targets and the period before, but never the name', () => {
    const profile = { name: 'Zed', sex: 'male', age: 34, heightCm: 180, weightKg: 80, goal: 'muscle', pace: 0.5, dayJob: 'seated', sessions: 4, minutes: 45, experience: 'regular', eating: 'open', allergens: ['nuts'], health: [], bedtime: '23:00' } as const;
    const data = { daily: [...daily, { date: '2026-12-22', water: 1500, steps: 6000 }], scans: [], waterGoal: 2500, profile: { ...profile, allergens: [...profile.allergens], health: [] } };
    const m = metrics(data, '2026-12-28', '2026-12-30');
    const out = payload('week', m, { profile: data.profile, waterGoal: 2500, stepGoal: 7000, previous: metrics(data, '2026-12-21', '2026-12-27'), stillRunning: true });
    expect(out).toMatchObject({ person: { goal: expect.any(String), ageBand: '30 to 39', plannedSessionsPerWeek: 4 }, targets: { steps: 7000, waterMl: 2500 }, previous: { loggedDays: 1, summary: { activity: { averageSteps: 6000 } } }, stillRunning: true });
    expect(JSON.stringify(out)).not.toMatch(/Zed|nuts|secret|journal|"mood"/);
  });

  it('holds a reply to the agreed shape', () => {
    const reply = { headline: 'Good week', next_focus: 'Water', recommendations: [{ metric: 'food', action: 'Eat', reason: 'x' }], observations: Array.from({ length: 8 }, () => ({ metric: 'water', tone: 'great', finding: 'f', evidence: 'e' })) };
    const a = parseAnalysis(JSON.stringify(reply), ['water']);
    expect([a.observations.length, a.observations[0].tone, a.recommendations.length]).toEqual([5, 'neutral', 0]);
    expect(() => parseAnalysis('{}', ['water'])).toThrow();
  });
});

describe('water and reminders', () => {
  it('passes milestones and counts the streak', () => {
    expect(progress(1300, 2500)).toMatchObject({ reached: 2, label: 'Halfway', toNext: 575 });
    expect(streak(daily, 2500, '2026-12-29')).toBe(1);
  });

  it('lists what is due and writes a calendar', () => {
    const all = reminders({ ...DEFAULTS, water: { on: true, from: '08:00', to: '12:00', every: 2 } });
    expect(all.map((r) => r.time)).toEqual(['08:00', '10:00', '12:00']);
    expect(due(all, '08:00', '10:30').map((r) => r.time)).toEqual(['10:00']);
    expect(calendarFile(all, '2026-12-30').match(/BEGIN:VALARM/g)).toHaveLength(3);
  });
});
