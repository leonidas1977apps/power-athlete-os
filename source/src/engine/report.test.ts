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
