import { describe, expect, it } from 'vitest';
import { initial, isPhoto } from './me';

describe('your picture', () => {
  it('uses just the first letter of your name', () => {
    expect(initial('  sam jones ')).toBe('S');
    expect(initial('élodie')).toBe('É');
    expect(initial('')).toBe('');
    expect(initial(undefined)).toBe('');
  });

  it('tells a photo from a silhouette choice', () => {
    expect(isPhoto('data:image/jpeg;base64,AA')).toBe(true);
    expect(isPhoto('female')).toBe(false);
    expect(isPhoto('')).toBe(false);
  });
});
