// Plays the synth parts. Browsers only allow sound after a tap.
import { prefs } from './prefs';
import { render, scenePart, type Part } from './synth';

let ctx: AudioContext | null = null;
let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

function play(part: Part, volume: number) {
  if (!prefs.sound()) return;
  ctx ??= new AudioContext();
  void ctx.resume();
  const [left, right] = render(part, ctx.sampleRate);
  const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buffer.copyToChannel(left, 0);
  buffer.copyToChannel(right, 1);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  source.start();
  playing = { source, gain };
}

/** Fades the old part out under the new one, so scenes flow into each other. */
export function stopJingle() {
  if (!playing || !ctx) return;
  const { source, gain } = playing;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
  source.stop(ctx.currentTime + 1);
  playing = null;
}

/** The part that goes with an intro scene. It outlasts the scene, so there is no gap. */
export function playScene(scene: number) {
  stopJingle();
  play(scenePart(scene, 6.5), 0.6);
}

/** A short rise for finishing setup. */
export function fanfare() {
  stopJingle();
  play({ ...scenePart(4, 3), from: 66 }, 0.5);
}
