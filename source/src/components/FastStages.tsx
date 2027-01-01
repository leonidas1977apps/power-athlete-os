import { useEffect, useRef, useState } from 'react';
import { useApp } from '../data';
import { CLEAN_UP, STAGES, fuels, stageAt } from '../content/fasting';
import { guard } from '../engine/targets';
import { prefs } from '../lib/prefs';
import { GuideBody } from './art/Guide';
import { Sheet } from './Info';
import { Button } from './ui';

const LONGEST = 40;
/** A narrated animation, under three minutes, by the education channel Tender Intellects. */
const VIDEO = 'oYXM8bDCQqQ';

/** Nothing is asked of YouTube until play is tapped. */
function CleanUpVideo({ playing, onPlay }: { playing: boolean; onPlay: () => void }) {
  const [offline, setOffline] = useState(false);
  return (
    <div className="mt-3 space-y-2">
      {playing ? (
        <iframe className="aspect-video w-full rounded-xl border-0 bg-bg" title="What is autophagy? An animation by Tender Intellects" src={`https://www.youtube-nocookie.com/embed/${VIDEO}?autoplay=1&playsinline=1&rel=0&cc_load_policy=1`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={() => (navigator.onLine ? onPlay() : setOffline(true))} className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-line bg-bg">
          <span aria-hidden className="fab flex h-14 w-14 items-center justify-center rounded-full text-xl text-on-volt">▶</span>
          <span className="text-sm font-bold">Watch: what is autophagy?</span>
          <span className="text-xs text-muted">3 minute animation, plays from YouTube</span>
        </button>
      )}
      {offline && !playing && <p role="status" className="text-sm font-semibold text-warn">The video needs a connection.</p>}
      <p className="text-xs text-muted">A school biology animation by Tender Intellects, and YouTube may show adverts. It does not say how long you would need to fast: that is not known in people.</p>
    </div>
  );
}

/** One fuel as a tube that fills and empties. */
function Tube({ x, level, colour, label }: { x: number; level: number; colour: string; label: string }) {
  return (
    <g transform={`translate(${x} 18)`}>
      <rect width="42" height="112" rx="21" fill="var(--color-raised)" />
      <clipPath id={`tube${x}`}><rect width="42" height="112" rx="21" /></clipPath>
      <g clipPath={`url(#tube${x})`}>
        <rect width="42" height="112" fill={colour} className="transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleY(${level})`, transformOrigin: '0 112px' }} />
      </g>
      <text x="21" y="130" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-ink)">{label}</text>
    </g>
  );
}

function Explorer({ now }: { now?: number }) {
  const [hours, setHours] = useState(() => Math.min(LONGEST, Math.floor(now ?? 0)));
  const stage = stageAt(hours);
  const level = fuels(hours);
  const live = now == null ? null : stageAt(now);
  // Closing the section takes the player away, so it does not carry on unseen.
  const [playing, setPlaying] = useState(false);
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Stage of the fast" className="grid grid-cols-5 gap-1">
        {STAGES.map((s) => (
          <button key={s.short} type="button" role="radio" aria-checked={s === stage} onClick={() => setHours(s === live ? Math.min(LONGEST, Math.floor(now!)) : s.from)}
            className={`min-h-12 rounded-xl px-1 text-xs font-bold ${s === stage ? 'fab text-on-volt' : 'bg-raised text-muted'}`}>
            {s.short}
            <span className="block text-[0.625rem] font-semibold">{s === live ? '● now' : `${s.from} h`}</span>
          </button>
        ))}
      </div>
      <svg viewBox="0 0 320 160" role="img" aria-label={`Illustration of fuel use about ${hours} hours after eating`} className="card w-full rounded-3xl border border-line bg-bg">
        <ellipse cx="66" cy="80" rx="58" ry="66" fill="var(--color-body)" opacity="0.12" />
        <g transform="translate(6 2) scale(0.98)"><GuideBody who={prefs.guide()} pose={stage.pose} skin={prefs.skin()} /></g>
        <Tube x={140} level={level.meal} colour="var(--color-food)" label="Meal" />
        <Tube x={198} level={level.liver} colour="var(--color-accent2)" label="Liver store" />
        <Tube x={256} level={level.fat} colour="var(--color-body)" label="Fat" />
      </svg>
      <label className="block text-xs font-semibold text-muted">
        Drag through the hours since eating: {hours} h
        <input type="range" min={0} max={LONGEST} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="mt-2 h-11 w-full accent-[var(--color-volt)]" />
      </label>
      <section aria-live="polite" key={stage.short} className="enter-fade space-y-2">
        <h3 className="text-lg font-black">{stage.title} <span className="text-xs font-semibold text-muted">about {stage.from} to {stage.to} hours</span></h3>
        <p>{stage.happening}</p>
        <p><strong>You might feel:</strong> {stage.feel}</p>
        <p><strong>What helps:</strong> {stage.helps}</p>
      </section>
      {now != null && stage !== live && <Button className="w-full" onClick={() => setHours(Math.min(LONGEST, Math.floor(now)))}>Back to now</Button>}
      <details className="rounded-2xl bg-raised p-3" onToggle={(e) => { if (!e.currentTarget.open) setPlaying(false); }}>
        <summary className="min-h-8 cursor-pointer font-bold">Cell clean-up (autophagy)</summary>
        <p className="mt-1">{CLEAN_UP}</p>
        <CleanUpVideo playing={playing} onPlay={() => setPlaying(true)} />
      </details>
      <p className="text-warn">▲ Faint, confused or heart racing? End the fast, eat and get medical advice.</p>
      <p className="text-xs text-muted">Timings are typical and yours will differ with your last meal, activity and body. The picture shows the direction of travel, not your own levels. Not medical advice.</p>
    </div>
  );
}

/** The way in from a fasting card. `hours` is the time since the last meal, when the app knows it. */
export default function FastStages({ hours }: { hours?: number }) {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // On Today, draws the eye once when it is first scrolled into view.
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    const el = button.current;
    if (!el || !['', '#today'].includes(location.hash) || !('IntersectionObserver' in window)) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNudge(true); seen.disconnect(); } }, { threshold: 1, rootMargin: '0px 0px -96px 0px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  // Never shown to anyone fasting is not suggested to.
  if (state.profile && guard(state.profile).noFasting) return null;
  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(true)} onAnimationEnd={() => setNudge(false)} className={`${nudge ? 'nudge ' : ''}mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-2 text-left`}>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">What’s happening in your body</span>
          <span className="block text-xs text-muted">{hours == null ? 'Explore the stages of a fast' : `Now: ${stageAt(hours).title.toLowerCase()}, about ${Math.floor(hours)} h since eating`}</span>
        </span>
        <span aria-hidden className="text-lg text-volt">›</span>
      </button>
      {open && <Sheet title="Inside your fast" onClose={() => setOpen(false)}><Explorer now={hours} /></Sheet>}
    </>
  );
}
