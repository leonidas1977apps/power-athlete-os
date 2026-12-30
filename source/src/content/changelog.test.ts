import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { RELEASES, code, unseen } from './changelog';

describe('change log', () => {
  // Fails when a new version is made without saying what changed.
  it('has an entry for this version', () => expect(RELEASES[0].build).toBe(Number(pkg.version.split('.')[1])));
  it('lists every build once, newest first', () => expect(RELEASES.map((r) => r.build)).toEqual(Array.from({ length: RELEASES.length }, (_, i) => RELEASES.length - i)));
  it('gives each item its own code', () => {
    const all = RELEASES.flatMap((r) => r.items.map((_, i) => code(r.build, i)));
    expect(new Set(all).size).toBe(all.length);
  });
  it('shows what was missed', () => {
    expect(unseen(27, 25).map((r) => r.build)).toEqual([27, 26]);
    expect(unseen(27).map((r) => r.build)).toEqual([27]);
  });
});
