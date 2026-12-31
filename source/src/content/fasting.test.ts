import { describe, expect, it } from 'vitest';
import { STAGES, fuels, stageAt } from './fasting';

describe('fasting stages', () => {
  it('covers the hours without gaps', () => {
    expect(STAGES.slice(1).map((s) => s.from)).toEqual(STAGES.slice(0, -1).map((s) => s.to));
    expect([stageAt(0).short, stageAt(12).short, stageAt(17.9).short, stageAt(60).short]).toEqual(['Digest', 'Switch', 'Switch', 'Deep']);
  });

  it('draws the liver store running down and fat taking over', () => {
    expect(fuels(0).meal).toBe(1);
    expect(fuels(30).meal).toBe(0);
    expect(fuels(24).liver).toBeLessThan(fuels(12).liver);
    expect(fuels(24).fat).toBeGreaterThan(fuels(12).fat);
    expect(fuels(99).fat).toBe(0.95);
  });
});
