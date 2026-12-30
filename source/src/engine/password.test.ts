import { describe, expect, it } from 'vitest';
import { RULES, strongEnough } from './password';

describe('password rules', () => {
  it('needs length, a capital and a number, but no symbol', () => {
    expect(RULES.map(([, met]) => met('abc'))).toEqual([false, false, false]);
    expect(strongEnough('abcdef1')).toBe(false);
    expect(strongEnough('Abcdef')).toBe(false);
    expect(strongEnough('Abcde1')).toBe(true);
  });
});
