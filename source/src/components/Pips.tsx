/** Where you are in a row of weeks, oldest on the left. The dots show there is more to swipe to, and can be tapped. */
export default function Pips({ count, at, onPick, name }: { count: number; at: number; onPick: (i: number) => void; name: (i: number) => string }) {
  if (count < 2) return null;
  return (
    <div className="flex justify-center">
      {Array.from({ length: count }, (_, i) => (
        <button key={i} type="button" aria-label={name(i)} aria-current={i === at ? 'true' : undefined} onClick={() => onPick(i)} className="flex h-8 min-w-4 items-center justify-center px-0.5">
          <span className={`block h-2 rounded-full transition-all motion-reduce:transition-none ${i === at ? 'w-5 bg-volt' : 'w-2 bg-muted/40'}`} />
        </button>
      ))}
    </div>
  );
}

/** How many seven-day blocks, ending today, it takes to reach the first record. Older ones are under Trends. */
export const weeksBack = (today: string, first: string | undefined, most = 12) =>
  first ? Math.min(most, Math.floor(Math.max(0, Date.parse(today) - Date.parse(first)) / (7 * 86_400_000)) + 1) : 1;
