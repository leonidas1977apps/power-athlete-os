// An original 1980s-style pad and lead, worked out sample by sample so there are no sound files to load.
// No imports: the same code can write a preview file outside the app.

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** One chord per intro scene, in D major, with a lead note that keeps climbing. */
export const PARTS: { chord: number[]; lead: number; then?: number[] }[] = [
  { chord: [50, 57, 62, 64, 66], lead: 69 }, // D add 9
  { chord: [43, 55, 59, 62, 66], lead: 71 }, // G major 7
  { chord: [47, 54, 59, 62, 66], lead: 74 }, // B minor 7
  { chord: [45, 52, 57, 62, 64], lead: 76, then: [45, 52, 57, 61, 64] }, // A, held note resolving
  { chord: [50, 57, 62, 66, 69], lead: 78 }, // D
];

/** A sawtooth with its hard edge smoothed, so high notes do not sound sour. */
function saw(phase: number, step: number) {
  let v = 2 * phase - 1;
  if (phase < step) { const t = phase / step; v -= t + t - t * t - 1; }
  else if (phase > 1 - step) { const t = (phase - 1) / step; v -= t * t + t + t + 1; }
  return v;
}

export interface Part { chord: number[]; lead: number; then?: number[]; from: number; seconds: number }

/** Left and right channels. The filter opens as it plays, and the lead slides up from the note before. */
export function render({ chord, lead, then, from, seconds }: Part, rate: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const length = Math.round(seconds * rate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const pad = chord.flatMap((midi, n) => [-6, 0, 6].map((cents, k) => ({ n, midi, k, detune: 2 ** (cents / 1200), phase: (n * 0.37 + k * 0.21) % 1 })));
  let leadA = 0, leadB = 0.5, sub = 0;
  // Two state-variable low-pass filters, one a side.
  const low = [0, 0], band = [0, 0];
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const attack = Math.min(1, t / 0.7);
    const release = Math.min(1, (seconds - t) / 1.2);
    const env = attack * attack * release;
    const vibrato = 1 + Math.sin(2 * Math.PI * 5.2 * t) * 0.004 * Math.min(1, Math.max(0, t - 1));
    const notes = then && t > seconds * 0.42 ? then : chord;
    let l = 0, r = 0;
    for (const v of pad) {
      const step = (freq(notes[v.n]) * v.detune) / rate;
      v.phase = (v.phase + step) % 1;
      const s = saw(v.phase, step) / pad.length;
      l += s * (v.k === 2 ? 0.4 : 1);
      r += s * (v.k === 0 ? 0.4 : 1);
    }
    // The lead glides into its note, then holds it.
    const glide = Math.min(1, t / 0.55);
    const pitch = freq(from + (lead - from) * glide * glide * (3 - 2 * glide)) * vibrato;
    const stepA = pitch / rate, stepB = (pitch * 1.004) / rate;
    leadA = (leadA + stepA) % 1;
    leadB = (leadB + stepB) % 1;
    const voice = (saw(leadA, stepA) + saw(leadB, stepB)) * 0.13 * Math.min(1, t / 0.35);
    // Filter sweep: opens over the part, with a slow wobble on top.
    const cutoff = 500 * 2 ** (2.6 * Math.min(1, t / (seconds * 0.7))) * (1 + 0.22 * Math.sin(2 * Math.PI * 0.45 * t));
    const f = 2 * Math.sin((Math.PI * cutoff) / rate);
    for (const [c, input] of [[0, l + voice], [1, r + voice]] as const) {
      low[c] += f * band[c];
      band[c] += f * (input - low[c] - 0.55 * band[c]);
    }
    sub = (sub + freq(notes[0] - 12) / rate) % 1;
    const bass = Math.sin(2 * Math.PI * sub) * 0.16;
    left[i] = (low[0] * 0.9 + bass) * env;
    right[i] = (low[1] * 0.9 + bass) * env;
  }
  // An echo that bounces between the sides.
  const delay = Math.round(rate * 0.36);
  for (let i = delay; i < length; i++) {
    const tail = Math.min(1, (length - i) / (rate * 0.2));
    left[i] += right[i - delay] * 0.24 * tail;
    right[i] += left[i - delay] * 0.24 * tail;
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  const level = peak ? 0.85 / peak : 0;
  for (let i = 0; i < length; i++) { left[i] *= level; right[i] *= level; }
  return [left, right];
}

export const scenePart = (scene: number, seconds: number): Part => {
  const at = scene % PARTS.length;
  return { ...PARTS[at], from: at ? PARTS[at - 1].lead : PARTS[0].lead - 12, seconds };
};
