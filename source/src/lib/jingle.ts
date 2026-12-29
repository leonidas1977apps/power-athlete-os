// An original, playful tune made with the Web Audio API, so there are no sound files to load.
// One bar of four beats at a time; the intro plays two bars for each scene.
import { prefs } from './prefs';

const BEAT = 60 / 112;
let ctx: AudioContext | null = null;
let out: GainNode | null = null;

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function note(at: number, midi: number, length: number, type: OscillatorType, volume: number) {
  const osc = ctx!.createOscillator();
  const gain = ctx!.createGain();
  osc.type = type;
  osc.frequency.value = freq(midi);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out!);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// [melody by half-beat (0 is a rest), bass by beat]
const BARS: [number[], number[]][] = [
  [[74, 0, 78, 81, 0, 78, 83, 81], [50, 57, 54, 57]],
  [[79, 0, 83, 79, 78, 0, 74, 0], [55, 62, 50, 57]],
  [[76, 79, 83, 0, 81, 79, 78, 76], [52, 59, 57, 61]],
  [[74, 78, 81, 86, 0, 85, 86, 0], [50, 57, 57, 50]],
];

function context() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
  }
  void ctx.resume();
  return ctx;
}

/** Plays the two bars that go with a scene. Browsers only allow this after a tap. */
export function playScene(scene: number) {
  stopJingle();
  if (!prefs.sound()) return;
  const start = context().currentTime + 0.05;
  out = ctx!.createGain();
  out.gain.value = 0.5;
  out.connect(ctx!.destination);
  for (let bar = 0; bar < 2; bar++) {
    const [melody, bass] = BARS[(scene * 2 + bar) % BARS.length];
    const at = start + bar * BEAT * 4;
    melody.forEach((m, i) => m && note(at + (i * BEAT) / 2, m, BEAT * 0.45, 'square', 0.07));
    bass.forEach((m, i) => note(at + i * BEAT, m, BEAT * 0.8, 'triangle', 0.22));
    [1, 3].forEach((i) => note(at + i * BEAT + BEAT / 2, 98, 0.06, 'sine', 0.05));
  }
}

/** A short upward chime for finishing setup. */
export function fanfare() {
  if (!prefs.sound()) return;
  const at = context().currentTime + 0.02;
  [74, 78, 81, 86].forEach((m, i) => note(at + i * 0.09, m, 0.4, 'triangle', 0.18));
}

export function stopJingle() {
  out?.disconnect();
  out = null;
}
