// The full screen for a rare moment: a completed day, a long streak or a target weight.
import { useEffect, useRef } from 'react';
import { still } from '../lib/motion';
import type { Cue } from '../lib/feel';

export interface Party { mark: 'diamond' | 'gold' | 'star'; title: string; text: string; close: string; link?: { label: string; href: string }; cue: Cue }

const MARKS = {
  diamond: <path d="M6 4h12l4 6-10 11L2 10z" fill="#7fe3f5" />,
  gold: <circle cx="12" cy="12" r="11" fill="#f5c542" />,
  star: <><circle cx="12" cy="12" r="11" fill="#f5c542" /><path d="M12 5.5l1.9 4 4.4.5-3.3 3 .9 4.4L12 15.2 8.1 17.4 9 13l-3.3-3 4.4-.5z" fill="#3a2a00" /></>,
};

function burst(canvas: HTMLCanvasElement, many: number) {
  const w = (canvas.width = canvas.offsetWidth);
  const h = (canvas.height = canvas.offsetHeight);
  const c = canvas.getContext('2d');
  if (!c) return;
  const style = getComputedStyle(document.documentElement);
  const colours = [style.getPropertyValue('--color-volt'), style.getPropertyValue('--color-accent2'), '#f5c542'];
  const bits = Array.from({ length: many }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 6;
    return { x: w / 2, y: h * 0.38, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2, size: 3 + Math.random() * 4, colour: colours[i % colours.length] };
  });
  let frame = 0;
  const step = () => {
    c.clearRect(0, 0, w, h);
    frame++;
    for (const b of bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.16;
      b.vx *= 0.985;
      c.globalAlpha = Math.max(0, 1 - frame / 90);
      c.fillStyle = b.colour;
      c.beginPath();
      c.arc(b.x, b.y, b.size / 2, 0, 7);
      c.fill();
    }
    if (frame < 90 && canvas.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export default function Celebration({ party, onClose }: { party: Party; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    if (!still() && canvas.current) burst(canvas.current, party.cue === 'milestone' ? 90 : 45);
    // Caught first, so Escape does not also close a sheet underneath.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onCloseRef.current(); } };
    addEventListener('keydown', key, true);
    return () => { removeEventListener('keydown', key, true); opener?.focus(); };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={party.title} className="enter-fade fixed inset-0 z-[70] flex flex-col items-center justify-center bg-bg/[0.97] p-7 text-center backdrop-blur-md">
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      <svg aria-hidden viewBox="0 0 24 24" className="tick-pop mb-5 h-28 w-28">{MARKS[party.mark]}</svg>
      <h2 className="mb-2 text-3xl font-bold tracking-tight">{party.title}</h2>
      <p className="mb-6 max-w-[28ch] text-muted">{party.text}</p>
      <div className="relative flex w-full max-w-xs flex-col gap-2">
        {party.link && <a href={party.link.href} onClick={onClose} className="rounded-xl bg-volt px-4 py-3 text-sm font-bold text-on-volt">{party.link.label}</a>}
        <button ref={close} type="button" onClick={onClose} className={`min-h-12 rounded-xl px-4 text-sm font-bold ${party.link ? 'bg-raised' : 'bg-volt text-on-volt'}`}>{party.close}</button>
      </div>
    </div>
  );
}
