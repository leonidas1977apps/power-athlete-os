import { useEffect, useRef, useState } from 'react';
import { forceUpdate } from '../lib/update';

/** How far the finger must travel, after damping, before letting go refreshes. */
const TRIGGER = 70;

/** Is this touch somewhere a downward drag means "refresh", not scrolling or typing? */
function canPull(target: EventTarget | null) {
  if (window.scrollY > 0 || !(target instanceof Element)) return false;
  if (target.closest('[role=dialog], [data-no-pull], input, textarea, select')) return false;
  for (let el: Element | null = target; el; el = el.parentElement) if (el.scrollTop > 0) return false;
  return true;
}

/**
 * Our own pull to refresh. The browser's would reload the whole page; this reads the records again where they are,
 * and only reloads if a newer build of the app has arrived.
 */
export default function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [message, setMessage] = useState('');
  const distance = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    let done: ReturnType<typeof setTimeout>;
    const move = (d: number) => { distance.current = d; setPull(d); };
    const refresh = async () => {
      busy.current = true;
      setMessage('Refreshing…');
      dispatchEvent(new Event('athlete-os:refresh'));
      let result = 'Up to date';
      try {
        if (!navigator.onLine) result = 'Up to date on this device (offline)';
        else {
          const timeout = new Promise<never>((_, fail) => setTimeout(() => fail(new Error('slow')), 15_000));
          if ((await Promise.race([forceUpdate(() => true), timeout])) === 'updating') result = 'Installing the new version…';
        }
      } catch {
        result = 'Refreshed. Could not check for a new version';
      }
      setMessage(result);
      done = setTimeout(() => { setMessage(''); busy.current = false; }, 1800);
    };
    const start = (e: TouchEvent) => {
      from = !busy.current && e.touches.length === 1 && canPull(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const drag = (e: TouchEvent) => {
      if (!from) return;
      const dy = e.touches[0].clientY - from.y;
      if (e.touches.length > 1 || window.scrollY > 0 || Math.abs(e.touches[0].clientX - from.x) > Math.max(24, dy)) { from = null; return move(0); }
      move(Math.max(0, Math.min(100, dy * 0.5)));
    };
    const end = () => {
      if (from && distance.current >= TRIGGER) void refresh();
      from = null;
      move(0);
    };
    addEventListener('touchstart', start, { passive: true });
    addEventListener('touchmove', drag, { passive: true });
    addEventListener('touchend', end);
    addEventListener('touchcancel', end);
    return () => {
      clearTimeout(done);
      removeEventListener('touchstart', start);
      removeEventListener('touchmove', drag);
      removeEventListener('touchend', end);
      removeEventListener('touchcancel', end);
    };
  }, []);

  if (!message && pull < 12) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(var(--header-h)+0.5rem)] z-[60] flex justify-center px-4">
      <p className="rounded-full border border-line bg-raised px-4 py-2 text-sm font-semibold shadow-lg" style={message ? undefined : { opacity: Math.min(1, pull / TRIGGER), transform: `translateY(${pull / 4}px)` }}>
        {message || (pull >= TRIGGER ? '↻ Let go to refresh' : '↓ Pull to refresh')}
      </p>
    </div>
  );
}
