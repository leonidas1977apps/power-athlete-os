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
  it('shows the stand-ins the programme and sore joints use', () => {
    for (const n of ['Supported leg press, light to moderate', 'Cable pull-through, pain-free range', 'Neutral-grip machine shoulder press, pain-free range', 'Neutral-grip machine press, short range', 'Reverse pec deck, forearms on the pads']) expect(demoFor(n), n).toBeDefined();
  });
  it('shows nothing rather than a near miss', () => {
    for (const n of ['Wall push-up', 'Supported calf raise', 'Seated band row', 'Sled push (concentric-only)']) expect(demoFor(n)).toBeUndefined();
  });
});
