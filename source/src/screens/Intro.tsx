import { useEffect, useState } from 'react';
import { SCENES } from '../components/art/Scenes';
import Brand, { TAGLINE } from '../components/Brand';
import Icon from '../components/Icons';
import { playScene, stopJingle } from '../lib/jingle';
import { prefs } from '../lib/prefs';

const STILL = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCENE_MS = 4400;
/* The intro is always dark, so it carries the dark look's gradient whatever the theme. */
const GRADIENT = 'bg-linear-to-br from-[#c8f135] to-[#3fe0b6]';
const CTA = `min-h-13 w-full rounded-full text-base font-black text-[#0a0d12] ${GRADIENT}`;

/** A short animated welcome. Sound needs a tap, so it opens with one. */
export default function Intro({ onDone }: { onDone: () => void }) {
  const [at, setAt] = useState(-1);
  const [sound, setSound] = useState(prefs.sound);
  const last = at === SCENES.length - 1;
  const scene = SCENES[Math.max(0, at)];

  useEffect(() => () => stopJingle(), []);
  useEffect(() => {
    if (at < 0) return;
    playScene(at);
    if (last || STILL()) return;
    const timer = setTimeout(() => setAt(at + 1), SCENE_MS);
    return () => clearTimeout(timer);
  }, [at, last]);

  const toggle = () => {
    prefs.setSound(!sound);
    setSound(!sound);
    if (sound) stopJingle();
    else if (at >= 0) playScene(at);
  };
  const begin = (withSound: boolean) => { prefs.setSound(withSound); setSound(withSound); setAt(0); };
  const done = () => { stopJingle(); onDone(); };

  return (
    <main className="flex min-h-dvh flex-col text-white transition-colors duration-700" style={{ background: scene.sky }}>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="flex min-h-11 items-center gap-2">
          <div className="flex flex-1 gap-1.5" aria-label={`Scene ${Math.max(1, at + 1)} of ${SCENES.length}`}>
            {SCENES.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= at ? GRADIENT : 'bg-white/20'}`} />)}
          </div>
          <button type="button" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} aria-pressed={sound} onClick={toggle} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15"><Icon name={sound ? 'sound' : 'muted'} className="h-5 w-5" /></button>
          <button type="button" onClick={done} className="min-h-11 rounded-full bg-white/15 px-4 text-sm font-bold">Skip</button>
        </div>

        <div className="mt-3 text-center">
          <Brand className="items-center text-4xl" />
          <p className="mt-2 text-xs font-bold text-white/70">{TAGLINE}</p>
        </div>

        <div className="relative my-auto py-4">
          <svg key={at} viewBox="0 0 320 260" aria-hidden className="art-pop w-full overflow-hidden rounded-3xl border border-white/10 shadow-2xl">{scene.art}</svg>
          {at >= 0 && (
            <>
              <button type="button" aria-label="Previous scene" disabled={at === 0} onClick={() => setAt(at - 1)} className="absolute inset-y-0 left-0 w-1/3" />
              <button type="button" aria-label="Next scene" disabled={last} onClick={() => setAt(at + 1)} className="absolute inset-y-0 right-0 w-2/3" />
            </>
          )}
        </div>

        <div aria-live="polite" className="mb-8 min-h-28 text-center">
          <h1 className="text-3xl font-black tracking-tight">{scene.title}</h1>
          <p className="mt-2 text-white/85">{scene.text}</p>
        </div>

        {at < 0 ? (
          <div className="space-y-2">
            <button type="button" onClick={() => begin(true)} className={CTA}>Show me, with sound</button>
            <button type="button" onClick={() => begin(false)} className="min-h-11 w-full text-sm font-bold underline">Without sound</button>
          </div>
        ) : (
          <button type="button" onClick={() => (last ? done() : setAt(at + 1))} className={CTA}>{last ? 'Build my plan' : 'Next'}</button>
        )}
      </div>
    </main>
  );
}
