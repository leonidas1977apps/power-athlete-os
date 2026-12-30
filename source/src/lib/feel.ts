// The short sounds and buzzes that confirm something went in. Sound is off until it is asked for,
// because a web app cannot tell whether the phone is on silent. Moving around makes no sound at all.
import { prefs } from './prefs';

export type Cue = 'save' | 'goal' | 'day' | 'milestone';

/** Pitch in hertz, start and length in seconds, loudness. */
const NOTES: Record<Cue, [number, number, number, number][]> = {
  save: [[880, 0, 0.09, 1], [1318.5, 0.07, 0.16, 1]],
  goal: [[659.3, 0, 0.22, 1], [830.6, 0.08, 0.24, 1], [987.8, 0.16, 0.36, 1]],
  day: [[523.3, 0, 0.25, 1], [659.3, 0.09, 0.25, 1], [784, 0.18, 0.25, 1], [1046.5, 0.27, 0.5, 1]],
  milestone: [[523.3, 0, 0.22, 1], [784, 0.09, 0.22, 1], [1046.5, 0.18, 0.28, 1], [1318.5, 0.27, 0.34, 1], [1568, 0.38, 0.55, 0.7], [1046.5, 0.38, 0.55, 0.6]],
};
const BUZZ: Record<Cue, number | number[]> = { save: 15, goal: [15, 60, 25], day: [20, 50, 20, 50, 40], milestone: [25, 60, 25, 60, 80] };

let ctx: AudioContext | null = null;

export function chime(cue: Cue) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [pitch, at, length, loud] of NOTES[cue]) {
      const start = ctx.currentTime + at;
      // The note and a faint octave above it, which gives it a bell's edge.
      for (const [multiple, share] of [[1, 1], [2.01, 0.18]]) {
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        tone.type = 'sine';
        tone.frequency.value = pitch * multiple;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.07 * loud * share, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        tone.connect(gain).connect(ctx.destination);
        tone.start(start);
        tone.stop(start + length + 0.02);
      }
    }
  } catch {
    /* no audio here */
  }
}

export function buzz(cue: Cue) {
  try {
    navigator.vibrate?.(BUZZ[cue]);
  } catch {
    /* blocked, or nothing to shake */
  }
}

export function feel(cue: Cue) {
  if (prefs.buzz()) buzz(cue);
  if (prefs.chimes()) chime(cue);
}
