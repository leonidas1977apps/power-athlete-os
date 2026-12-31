// One badge, large, with thickness: it spins in, and can be turned with a finger.
import { useEffect, useRef } from 'react';
import { type Category, type Tier } from '../../engine/badges';
import { badgeStory, type Goals } from '../../engine/badgeStory';
import { Sheet } from '../Info';
import BadgeArt, { BADGE_LOOK, SHIELD } from './BadgeArt';

const LAYERS = [-7, -5, -3, -1, 1, 3, 5, 7];
const hidden = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Shield({ fill }: { fill: string }) {
  return <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 h-full w-full"><path d={SHIELD} style={{ fill, stroke: fill }} strokeWidth="3" strokeLinejoin="round" /></svg>;
}

function Medal({ c, figure, earned }: { c: Category; figure: string; earned: boolean }) {
  const coin = useRef<HTMLDivElement>(null);
  const shine = useRef<HTMLDivElement>(null);
  const s = useRef({ x: 0, y: 0, speed: 0, held: null as null | { x: number; y: number; t: number } });
  const frame = useRef(0);
  const tone = earned ? BADGE_LOOK[c.key].colour : 'var(--color-muted)';

  const draw = () => {
    const { x, y } = s.current;
    if (coin.current) coin.current.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
    if (shine.current) shine.current.style.backgroundPosition = `${50 + Math.sin((y * Math.PI) / 180) * 120}% 0`;
  };
  // Carries on with the speed it was let go at, then settles on the nearest face.
  const coast = () => {
    cancelAnimationFrame(frame.current);
    const step = () => {
      const p = s.current;
      if (p.held) return;
      const face = Math.round(p.y / 180) * 180;
      if (Math.abs(p.speed) > 3) p.speed *= 0.95;
      else p.speed = p.speed * 0.8 + (face - p.y) * 0.02;
      p.y += p.speed;
      p.x *= 0.9;
      const done = Math.abs(face - p.y) < 0.2 && Math.abs(p.speed) < 0.2 && Math.abs(p.x) < 0.2;
      if (done) { p.y = face; p.x = 0; }
      draw();
      if (!done) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = coin.current;
    if (!el || still() || !el.animate) return;
    el.animate(
      [{ transform: 'scale(0.2) rotateY(-900deg)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'scale(1.08) rotateY(12deg)', offset: 0.85 }, { transform: 'none' }],
      { duration: 1400, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
    );
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const release = () => { if (s.current.held) { s.current.held = null; coast(); } };
  return (
    <div className="flex justify-center py-4">
      <div
        role="img" tabIndex={0} aria-label={`${c.title} badge, ${earned ? 'earned' : 'not earned yet'}. Drag or use the arrow keys to turn it.`}
        className="h-60 w-60 cursor-grab touch-none select-none [perspective:800px]"
        onPointerDown={(e) => { cancelAnimationFrame(frame.current); coin.current?.getAnimations?.().forEach((a) => a.cancel()); s.current.held = { x: e.clientX, y: e.clientY, t: e.timeStamp }; s.current.speed = 0; e.currentTarget.setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => {
          const p = s.current;
          if (!p.held) return;
          const dx = (e.clientX - p.held.x) * 0.8;
          p.speed = Math.max(-40, Math.min(40, (dx / Math.max(8, e.timeStamp - p.held.t)) * 16));
          p.y += dx;
          p.x = Math.max(-35, Math.min(35, p.x - (e.clientY - p.held.y) * 0.4));
          p.held = { x: e.clientX, y: e.clientY, t: e.timeStamp };
          draw();
        }}
        onPointerUp={release} onPointerCancel={release}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); s.current.speed = e.key === 'ArrowLeft' ? -14 : 14; coast(); } }}
      >
        <div ref={coin} className="relative h-full w-full [transform-style:preserve-3d]">
          {LAYERS.map((z) => <div key={z} className="absolute inset-0" style={{ transform: `translateZ(${z}px)` }}><Shield fill={`color-mix(in srgb, ${tone} 55%, black)`} /></div>)}
          <div className="absolute inset-0" style={{ ...hidden, transform: 'translateZ(8px)' }}>
            <Shield fill="var(--color-surface)" />
            <BadgeArt kind={c.key} figure={figure} earned={earned} className="relative h-full w-full" />
            {earned && <div ref={shine} className="pointer-events-none absolute inset-0 [clip-path:polygon(50%_4%,90%_20%,90%_52%,79%_79%,50%_96%,21%_79%,10%_52%,10%_20%)]" style={{ background: 'linear-gradient(110deg, transparent 40%, rgb(255 255 255 / 0.22) 50%, transparent 60%) 50% 0 / 250% 100% no-repeat' }} />}
          </div>
          <div className="absolute inset-0" style={{ ...hidden, transform: 'rotateY(180deg) translateZ(8px)' }}>
            <Shield fill={`color-mix(in srgb, ${tone} 30%, var(--color-surface))`} />
            <div className="absolute inset-0 flex flex-col items-center justify-center pb-4 text-center">
              <span className="text-3xl font-black italic">APEX</span>
              <span className="text-xs font-bold text-muted">{c.title}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BadgeViewer({ c, tier, figure, goals, onClose }: { c: Category; tier: Tier; figure: string; goals: Goals; onClose: () => void }) {
  const story = badgeStory(c, tier, goals);
  return (
    <Sheet tall title={tier.label} onClose={onClose}>
      <div className="text-center">
        <Medal c={c} figure={figure} earned={!!tier.earned} />
        <p className="mb-4 text-xs text-muted">Drag the badge to spin it.</p>
      </div>
      <dl className="space-y-3">
        {([['What it is for', story.what], [tier.earned ? 'Why you have it' : 'Where you are', story.why], ['What is next', story.more]] as const).map(([term, text]) => (
          <div key={term} className="rounded-2xl bg-raised p-3"><dt className="text-xs font-bold text-volt">{term}</dt><dd className="mt-1">{text}</dd></div>
        ))}
      </dl>
    </Sheet>
  );
}
