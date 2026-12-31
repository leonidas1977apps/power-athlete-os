// Bottom sheets rise and fall on the same curve: 300 ms, cubic ease in and out.
import { useLayoutEffect, useRef } from 'react';

const TIMING = { duration: 300, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * For an overlay whose first child is the panel. A sheet can be dismissed from many places, and its
 * component is gone at once, so the exit is played by a copy left behind for those 300 ms.
 */
export function useSheetMotion() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const overlay = ref.current;
    if (!overlay || still()) return;
    const panel = overlay.firstElementChild as HTMLElement;
    overlay.animate([{ backgroundColor: 'transparent' }, {}], TIMING);
    panel.animate([{ transform: 'translateY(100vh)' }, { transform: 'none' }], TIMING);
    return () => {
      const ghost = overlay.cloneNode(true) as HTMLDivElement;
      ghost.inert = true;
      ghost.setAttribute('aria-hidden', 'true');
      ghost.style.pointerEvents = 'none';
      ghost.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
      const scrolled = [...overlay.querySelectorAll('*')].map((e) => e.scrollTop);
      document.body.append(ghost);
      ghost.querySelectorAll('*').forEach((e, i) => { if (scrolled[i]) e.scrollTop = scrolled[i]; });
      ghost.animate([{}, { backgroundColor: 'transparent' }], { ...TIMING, fill: 'forwards' });
      // From wherever a drag left it.
      const out = (ghost.firstElementChild as HTMLElement).animate([{ transform: panel.style.transform || 'none' }, { transform: 'translateY(100vh)' }], { ...TIMING, fill: 'forwards' });
      out.onfinish = out.oncancel = () => ghost.remove();
      // In case the page is hidden and animations are paused.
      setTimeout(() => ghost.remove(), 600);
    };
  }, []);
  return ref;
}
