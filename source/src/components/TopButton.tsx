// The way back up, at the end of a long page. It sits in the page itself and in the middle,
// so it never covers anything and stays clear of the add button floating on the right.
import { useEffect, useState } from 'react';

export default function TopButton() {
  const [long, setLong] = useState(false);
  // Only offered where there is somewhere to go back up from.
  useEffect(() => {
    const look = () => setLong(document.body.scrollHeight > innerHeight * 1.5);
    const watch = new ResizeObserver(look);
    watch.observe(document.body);
    addEventListener('resize', look);
    return () => { watch.disconnect(); removeEventListener('resize', look); };
  }, []);
  if (!long) return null;
  const up = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <div className="flex justify-center pt-2">
      <button type="button" aria-label="Back to the top of the page" onClick={up} className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-5 text-sm font-bold">
        <span aria-hidden>↑</span>Top
      </button>
    </div>
  );
}
