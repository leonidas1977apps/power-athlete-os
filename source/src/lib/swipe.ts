import { useRef, type TouchEvent } from 'react';

/** A sideways flick. Mostly vertical movement is left alone, so the page still scrolls. */
export function useSwipe(onEarlier: () => void, onLater: () => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => { from.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; },
    onTouchEnd: (e: TouchEvent) => {
      if (!from.current) return;
      const dx = e.changedTouches[0].clientX - from.current.x;
      const dy = e.changedTouches[0].clientY - from.current.y;
      from.current = null;
      // Dragging the page to the right pulls the earlier week into view.
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx > 0 ? onEarlier : onLater)();
    },
  };
}
