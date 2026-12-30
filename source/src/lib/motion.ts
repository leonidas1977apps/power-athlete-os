// Movement on Android's "emphasised" curve: a quick start and a long, soft landing.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const EASE = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * For content that lies side by side, such as tabs in a row or the steps of setup. Going further along
 * pushes the new content in from the right; going back pulls it in from the left.
 */
export function useSlide<T extends HTMLElement = HTMLDivElement>(position: number) {
  const ref = useRef<T>(null);
  const last = useRef(position);
  useLayoutEffect(() => {
    if (position === last.current) return;
    const forward = position > last.current;
    last.current = position;
    if (still()) return;
    ref.current?.animate([{ opacity: 0, transform: `translateX(${forward ? 24 : -24}%)` }, { opacity: 1, transform: 'none' }], { duration: forward ? 450 : 350, easing: EASE });
  }, [position]);
  return ref;
}

/** The figure last shown under each name, so it can roll on from there after a screen change. */
const shown = new Map<string, number>();

/** A figure that rolls to its new value. `start` is where it begins the very first time it is seen. */
export function useRolled(target: number, key: string, start = target) {
  const [value, setValue] = useState(() => shown.get(key) ?? start);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    const set = (v: number) => { current.current = v; setValue(v); };
    shown.set(key, target);
    if (from === target) return;
    if (still()) return set(target);
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - began) / 700));
      set(from + (target - from) * (1 - (1 - p) ** 3));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // Frames pause while the page is hidden, so the final figure is set either way.
    const settle = setTimeout(() => set(target), 800);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); };
  }, [target, key]);
  return value;
}
