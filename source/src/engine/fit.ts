// Reads workouts out of a .fit file, the binary format used by Amazfit, Garmin and others.
import { make, type Imported } from './watch';

const EPOCH = Date.UTC(1989, 11, 31) / 1000;
const SESSION = 18;
const RECORD = 20;
const TIMESTAMP = 253;

type Values = Record<number, number>;
interface Definition { global: number; little: boolean; fields: { num: number; size: number }[]; extra: number }

/** Every session and record message, keyed by field number. Unset fields are left out. */
function messages(data: ArrayBuffer): { sessions: Values[]; records: Values[] } {
  const view = new DataView(data);
  const sessions: Values[] = [];
  const records: Values[] = [];
  let at = 0;
  // Some apps join several files end to end.
  while (at + 12 <= view.byteLength) {
    const headerSize = view.getUint8(at);
    if (headerSize < 12 || at + headerSize > view.byteLength || view.getUint32(at + 8, false) !== 0x2e464954) break;
    const end = Math.min(view.byteLength, at + headerSize + view.getUint32(at + 4, true));
    const definitions: Definition[] = [];
    let last = 0;
    let p = at + headerSize;
    while (p < end) {
      const head = view.getUint8(p++);
      const compressed = (head & 0x80) !== 0;
      if (!compressed && head & 0x40) {
        if (p + 5 > end) break;
        const little = view.getUint8(p + 1) === 0;
        const global = view.getUint16(p + 2, little);
        let count = view.getUint8(p + 4);
        p += 5;
        if (p + count * 3 > end) break;
        const fields: Definition['fields'] = [];
        for (; count > 0; count--, p += 3) fields.push({ num: view.getUint8(p), size: view.getUint8(p + 1) });
        let extra = 0;
        if (head & 0x20) {
          let developer = view.getUint8(p++);
          if (p + developer * 3 > end) break;
          for (; developer > 0; developer--, p += 3) extra += view.getUint8(p + 1);
        }
        definitions[head & 0x0f] = { global, little, fields, extra };
        continue;
      }
      const def = definitions[compressed ? (head >> 5) & 0x03 : head & 0x0f];
      if (!def) break;
      const length = def.fields.reduce((n, f) => n + f.size, def.extra);
      if (p + length > end) break;
      const values: Values = {};
      let q = p;
      for (const { num, size } of def.fields) {
        // All bits set means "no value". Text and lists are not needed here.
        const value = size === 1 ? view.getUint8(q) : size === 2 ? view.getUint16(q, def.little) : size === 4 ? view.getUint32(q, def.little) : undefined;
        if (value !== undefined && value !== 2 ** (size * 8) - 1) values[num] = value;
        q += size;
      }
      p += length;
      if (compressed) values[TIMESTAMP] = last + (((head & 0x1f) - (last & 0x1f)) & 0x1f);
      if (values[TIMESTAMP] !== undefined) last = values[TIMESTAMP];
      if (def.global === SESSION) sessions.push(values);
      else if (def.global === RECORD) records.push(values);
    }
    at = end + 2; // two-byte checksum
  }
  return { sessions, records };
}

const SPORTS: Record<number, string> = { 1: 'Running', 2: 'Cycling', 4: 'Gym cardio', 5: 'Swimming', 10: 'Training', 11: 'Walking', 13: 'Skiing', 15: 'Rowing', 17: 'Hiking', 19: 'Paddling', 37: 'Paddleboarding', 41: 'Kayaking' };
const SUB_SPORTS: Record<number, string> = { 1: 'Treadmill running', 6: 'Indoor cycling', 14: 'Indoor rowing', 15: 'Elliptical', 16: 'Stair climbing', 20: 'Strength training', 43: 'Yoga', 44: 'Pilates' };

/** The device's own clock time, as "2026-12-30 07:15:00". */
function localTime(fitSeconds: number): string {
  const d = new Date((fitSeconds + EPOCH) * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

export function fitWorkouts(data: ArrayBuffer): Imported[] {
  const { sessions, records } = messages(data);
  const found = sessions.flatMap((s) => {
    const start = s[2] ?? s[TIMESTAMP];
    if (start === undefined) return [];
    const name = SUB_SPORTS[s[6]] ?? SPORTS[s[5]] ?? 'Workout';
    // Timer time leaves out pauses; elapsed time is the fallback.
    return [make(name, localTime(start), (s[8] ?? s[7] ?? 0) / 60_000, (s[9] ?? 0) / 100_000, s[11] ?? 0)];
  });
  if (found.length) return found;
  // A recording cut short has no summary, so work one out from its readings.
  const times = records.map((r) => r[TIMESTAMP]).filter((t) => t !== undefined);
  if (times.length < 2) return [];
  const distance = records.reduce((n, r) => Math.max(n, r[5] ?? 0), 0);
  return [make('Workout', localTime(times[0]), (times[times.length - 1] - times[0]) / 60, distance / 100_000, 0)];
}
