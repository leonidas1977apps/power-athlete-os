import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import protocol from '../seed/protocol.json';
import { clip, DEMOS, demoFor, still } from './demos';

describe('exercise demonstrations', () => {
  it('has both files for every demonstration', () => {
    for (const d of DEMOS) for (const f of [clip(d), still(d)]) expect(existsSync(f.replace('./', 'public/')), f).toBe(true);
  });
  it('covers every move in the main programme', () => {
    const names = Object.values(protocol.sessions).flatMap((s) => s.exercises.map((e) => e.name));
    expect(names.filter((n) => !demoFor(n))).toEqual([]);
  });
  it('shows nothing rather than a near miss', () => {
    for (const n of ['Wall push-up', 'Supported calf raise', 'Seated band row', 'Sled push (concentric-only)']) expect(demoFor(n)).toBeUndefined();
  });
});
