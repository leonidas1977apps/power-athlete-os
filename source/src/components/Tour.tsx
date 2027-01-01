// Coach marks shown once after setup: the screen dims and one real control at a time is lit and explained.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Guide from './art/Guide';
import { Button } from './ui';
import { prefs } from '../lib/prefs';

const STEPS: [target: string, title: string, text: string][] = [
  ['log', 'Log from anywhere', 'This button floats here on every screen. Food, water, weight, training or a photo: it all starts with it.'],
  ['coach', 'Ask your coach', 'Your virtual coach. Ask anything about your figures and what to do next.'],
  ['account', 'Your account', 'Your login, goal, allergies, reminders, settings and backups.'],
  ['streak', 'Today', 'The circle shows how much of today is in. Enter anything and the day counts towards your streak. The more of the day you fill in, the better the medal, from bronze to diamond. Rest days count too.'],
  ['eating', 'How to eat today', 'Today\'s eating pattern and protein, worked out from your answers. The ⓘ explains any of it.'],
  ['food', 'What is left in your day', 'Calories and protein fill up as you log. The arrow at the foot opens the detail.'],
  ['training', 'Your session', 'What to do today. Tap the arrow for the moves, or if you are short of time.'],
  ['tab-today', 'Today', 'Your plan for the day. This bar stays at the bottom so you can always get back.'],
  ['tab-log', 'Log', 'Where everything is recorded: food, water, training, weight, supplements, mood and photos.'],
  ['tab-trends', 'Trends', 'Weight and other lines over weeks. One day means little; the line is what counts.'],
  ['tab-biology', 'Biology', 'Foods to watch, blood results and documents about you.'],
  ['tab-badges', 'Badges', 'Your streak, your road to your goal and every badge. A number appears when there is something new.'],
];

const find = (t: string) => document.querySelector<HTMLElement>(`[data-tour="${t}"]`);

export default function Tour({ onDone }: { onDone: () => void }) {
  const steps = useMemo(() => STEPS.filter(([t]) => find(t)), []);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const next = useRef<HTMLDivElement>(null);
  const who = prefs.guide();

  useLayoutEffect(() => {
    const el = find(steps[i]?.[0]);
    if (!el) return;
    const measure = () => setBox(el.getBoundingClientRect());
    el.scrollIntoView({ block: el.getBoundingClientRect().height > innerHeight * 0.4 ? 'start' : 'center', behavior: 'instant' });
    // Keep a tall card clear of the header that stays at the top.
    if (el.getBoundingClientRect().top < 80 && !el.closest('nav, [data-topbar]')) scrollBy(0, el.getBoundingClientRect().top - 80);
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  }, [i, steps]);

  useEffect(() => { next.current?.querySelector<HTMLButtonElement>('button:last-child')?.focus({ preventScroll: true }); }, [i]);

  if (!steps.length || !box) return null;
  const [, title, text] = steps[i];
  const height = Math.min(box.height, innerHeight * 0.34);
  const above = box.top + height / 2 > innerHeight / 2;
  const end = () => { prefs.setTourDue(false); window.scrollTo(0, 0); onDone(); };

  return (
    <div className="fixed inset-0 z-[60] touch-none" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && end()}>
      <div aria-hidden className="pointer-events-none absolute rounded-2xl border-2 border-white transition-all duration-300" style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: height + 8, boxShadow: '0 0 0 200vmax rgb(0 0 0 / 0.72)' }} />
      <div className="absolute inset-x-3 mx-auto max-w-md" style={above ? { bottom: innerHeight - box.top + 16 } : { top: box.top + height + 16 }}>
        <div className="art-pop rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <Guide who={who} pose="point" className="h-20 w-16" />
            <div aria-live="polite">
              <p className="text-base font-black">{title}</p>
              <p className="mt-1 text-sm">{text}</p>
            </div>
          </div>
          <div ref={next} className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-muted tabular-nums">{i + 1} of {steps.length}</span>
            <span className="flex gap-2">
              {i < steps.length - 1 && <Button onClick={end}>Skip</Button>}
              <Button variant="primary" onClick={() => (i < steps.length - 1 ? setI(i + 1) : end())}>{i < steps.length - 1 ? 'Next' : 'Got it'}</Button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
