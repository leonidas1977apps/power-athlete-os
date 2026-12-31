import { fmtDate } from '../engine/dates';

const round = 'h-11 w-11 flex-none rounded-full bg-raised text-lg disabled:opacity-30';

/** "25 Dec to 31 Dec", or the one day when both ends are the same. */
export function span(from: string, to: string) {
  const short = (d: string) => fmtDate(d, { day: 'numeric', month: 'short' });
  return from === to ? fmtDate(to, { weekday: 'short', day: 'numeric', month: 'short' }) : `${short(from)} to ${short(to)}`;
}

/** Step back and forward through time. A greyed arrow and a line of text mark where the records run out. */
export default function Pager({ label, earlier, later, onEarlier, onLater, className = '' }: { label: string; earlier: boolean; later: boolean; onEarlier: () => void; onLater: () => void; className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button type="button" aria-label="Earlier" disabled={!earlier} onClick={onEarlier} className={round}>‹</button>
      <p aria-live="polite" className="min-w-0 flex-1 text-center text-sm font-bold">
        {label}
        {!earlier && <span className="block text-xs font-normal text-muted">Start of your records</span>}
      </p>
      <button type="button" aria-label="Later" disabled={!later} onClick={onLater} className={round}>›</button>
    </div>
  );
}
