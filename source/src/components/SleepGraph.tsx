import { clockAfter, fmtMin, STAGES, stageTotals } from '../engine/sleep';
import type { SleepTrack } from '../types';

const LABEL = 22, BAR = 34, GAP = 10, LANE = LABEL + BAR + GAP;
const colour = (stage: string) => `var(--color-stage-${stage})`;

/** One night, a lane for each stage, joined where one stage gives way to the next. */
export default function SleepGraph({ track }: { track: SleepTrack }) {
  const totals = stageTotals(track);
  const lane = (stage: string) => STAGES.findIndex((s) => s.id === stage);
  const pct = (min: number) => `${(min / track.minutes) * 100}%`;
  const spoken = STAGES.map((s) => `${s.label} ${fmtMin(totals[s.id])}`).join(', ');
  return (
    <figure aria-label={`Sleep stages from ${track.start} to ${clockAfter(track.start, track.minutes)}: ${spoken}`}>
      <div className="relative" style={{ height: LANE * STAGES.length - GAP }}>
        {STAGES.map((s, i) => (
          <div key={s.id} className="absolute inset-x-0" style={{ top: i * LANE }}>
            <p className="relative z-10 w-fit bg-surface pr-2 text-sm font-semibold" style={{ height: LABEL }}>
              <span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: colour(s.id) }} />
              {s.label} <span className="font-normal text-muted tabular-nums">• {fmtMin(totals[s.id])}</span>
            </p>
            <div aria-hidden className="rounded-xl bg-raised" style={{ height: BAR }} />
          </div>
        ))}
        {track.spans.map(([stage, at], i) => {
          const before = track.spans[i - 1];
          if (!before || before[0] === stage) return null;
          const [a, b] = [before[0], stage].sort((x, y) => lane(x) - lane(y));
          return (
            <span key={`j${at}-${i}`} aria-hidden className="absolute w-0.5 -translate-x-1/2 opacity-60"
              style={{ left: pct(at), top: lane(a) * LANE + LABEL + BAR - 6, height: (lane(b) - lane(a)) * LANE - BAR + 12, background: `linear-gradient(${colour(a)}, ${colour(b)})` }} />
          );
        })}
        {track.spans.map(([stage, at, length], i) => (
          <span key={i} aria-hidden className="absolute rounded-md" style={{ left: pct(at), width: `max(2px, ${pct(length)})`, top: lane(stage) * LANE + LABEL, height: BAR, background: colour(stage) }} />
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-muted tabular-nums">
        <span>{track.start}<span className="block">To bed</span></span>
        <span>{clockAfter(track.start, track.minutes / 2)}</span>
        <span className="text-right">{clockAfter(track.start, track.minutes)}<span className="block">Up</span></span>
      </figcaption>
    </figure>
  );
}
