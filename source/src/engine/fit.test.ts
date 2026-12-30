import { describe, expect, it } from 'vitest';
import { fitWorkouts } from './fit';

type Field = [num: number, size: 1 | 2 | 4, value: number];

/** A definition followed by one data message. */
function message(global: number, fields: Field[], little = true): number[] {
  const bytes = (value: number, size: number) => {
    const out = Array.from({ length: size }, (_, i) => Math.floor(value / 256 ** i) % 256);
    return little ? out : out.reverse();
  };
  return [0x40, 0, little ? 0 : 1, ...bytes(global, 2), fields.length, ...fields.flatMap(([n, s]) => [n, s, 0]), 0x00, ...fields.flatMap(([, s, v]) => bytes(v, s))];
}

function file(body: number[]): ArrayBuffer {
  const n = body.length;
  return new Uint8Array([14, 16, 0, 0, n % 256, (n >> 8) % 256, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0, ...body, 0, 0]).buffer;
}

// Midday UTC, so the local date is the same in any time zone used for testing.
const START = Date.UTC(2026, 11, 29, 12) / 1000 - Date.UTC(1989, 11, 31) / 1000;
const session = (sport: number, sub: number): Field[] => [[253, 4, START + 1900], [2, 4, START], [5, 1, sport], [6, 1, sub], [7, 4, 1_900_000], [8, 4, 1_800_000], [9, 4, 500_000], [11, 2, 320]];

describe('fit files', () => {
  it('reads a session', () => {
    const [w] = fitWorkouts(file(message(18, session(1, 0))));
    expect(w.date).toBe('2026-12-29');
    expect(w.entry).toMatchObject({ name: 'Running', kind: 'cardio', minutes: 30, distanceKm: 5, kcal: 320 });
  });

  it('reads big-endian strength training', () => {
    const [w] = fitWorkouts(file(message(18, session(10, 20), false)));
    expect(w.entry).toMatchObject({ name: 'Strength training', kind: 'strength', minutes: 30 });
  });

  it('leaves out unset values and reads joined files', () => {
    const one = new Uint8Array(file(message(18, [[2, 4, START], [5, 1, 11], [9, 4, 0xffffffff], [11, 2, 0xffff]])));
    const two = new Uint8Array([...one, ...one]).buffer;
    const found = fitWorkouts(two);
    expect(found).toHaveLength(2);
    expect(found[0].entry.name).toBe('Walking');
    expect(found[0].entry.distanceKm).toBeUndefined();
    expect(found[0].entry.kcal).toBeUndefined();
  });

  it('works from readings when there is no summary', () => {
    const [w] = fitWorkouts(file([...message(20, [[253, 4, START], [5, 4, 0]]), ...message(20, [[253, 4, START + 600], [5, 4, 150_000]])]));
    expect(w.entry).toMatchObject({ name: 'Workout', minutes: 10, distanceKm: 1.5 });
  });

  it('returns nothing for other or cut-off files', () => {
    expect(fitWorkouts(new TextEncoder().encode('not a fit file at all').buffer)).toEqual([]);
    expect(fitWorkouts(file(message(18, session(1, 0))).slice(0, 30))).toEqual([]);
  });
});
