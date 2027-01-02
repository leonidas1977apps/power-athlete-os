import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiCoach } from './coach';
import { coachName } from './coachName';
import { prefs } from './prefs';

describe('the two journeys', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('stays with the drawn buddy until Enhanced is chosen', () => {
    prefs.setGuide('theo');
    expect(aiCoach()).toBeNull();
    expect(coachName()).toBe('Theo');
  });

  it('uses the AI coach in Enhanced, and gives the buddy back in Classic', () => {
    prefs.setGuide('theo');
    prefs.setJourney('enhanced');
    expect(coachName()).toBe('Zara');
    prefs.setAiCoach('kai');
    expect(coachName()).toBe('Kai');
    prefs.setJourney('classic');
    expect(coachName()).toBe('Theo');
  });
});
