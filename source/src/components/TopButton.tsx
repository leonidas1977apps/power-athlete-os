// The way back up. It floats in the middle, level with the add button on the right, and waits
// until someone has flicked down the page twice, so it is not in the way while they start reading.
import { useEffect, useState } from 'react';

const FLICKS = 2;
/** Nearer the top than this, there is nothing worth going back for. */
const NEAR = 200;

export default function TopButton() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let flicks = 0, last = scrollY, from: number | null = null, wheeled = 0;
    const look = () => setShown(flicks >= FLICKS && scrollY > NEAR);
    // A panel open over the page scrolls by itself, and does not count.
    const inPanel = (e: Event) => !!(e.target as Element).closest?.('[role="dialog"]');
    const start = (e: TouchEvent) => { from = inPanel(e) ? null : e.touches[0].clientY; };
    const end = (e: TouchEvent) => {
      if (from != null && from - e.changedTouches[0].clientY > 30) { flicks++; look(); }
      from = null;
    };
    // A mouse or trackpad: one run of the wheel, with its glide, is one flick.
    const wheel = (e: WheelEvent) => {
      if (e.deltaY <= 0 || inPanel(e)) return;
      if (e.timeStamp - wheeled > 200) flicks++;
      wheeled = e.timeStamp;
      look();
    };
    const scroll = () => {
      // Back at the top, the count starts again.
      if (scrollY < last && scrollY <= NEAR) flicks = 0;
      last = scrollY;
      look();
    };
    const on = { touchstart: start, touchend: end, wheel, scroll };
    for (const [name, f] of Object.entries(on)) addEventListener(name, f as EventListener, { passive: true });
    return () => { for (const [name, f] of Object.entries(on)) removeEventListener(name, f as EventListener); };
  }, []);
  if (!shown) return null;
  const up = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <button type="button" aria-label="Back to the top of the page" onClick={up}
      className="enter-fade fixed bottom-[calc(env(safe-area-inset-bottom)+5.375rem)] left-1/2 z-30 flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-surface px-5 text-sm font-bold shadow-lg shadow-black/40">
      <span aria-hidden>↑</span>Top
    </button>
  );
}
