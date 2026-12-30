import { useState } from 'react';
import { useApp } from '../data';
import { fmtDate, fmtSleep } from '../engine/dates';
import { stageTotals } from '../engine/sleep';
import { Card } from './ui';
import SleepGraph from './SleepGraph';

/** The stage-by-stage view of a night, with arrows to the nights either side. */
export default function SleepNight({ from, to }: { from: string; to: string }) {
  const { daily } = useApp();
  const nights = daily.filter((d) => d.sleepTrack && d.date >= from && d.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  const [picked, setPicked] = useState<string | null>(null);
  const found = nights.findIndex((d) => d.date === picked);
  const i = found < 0 ? nights.length - 1 : found;
  const night = nights[i];
  if (!night) return null;
  const track = night.sleepTrack!;
  const asleep = night.sleepMin ?? track.minutes - stageTotals(track).awake;
  const arrow = (to: number, label: string, mark: string) => (
    <button type="button" aria-label={label} disabled={!nights[to]} onClick={() => setPicked(nights[to].date)} className="h-11 w-11 rounded-full bg-raised text-lg disabled:opacity-30">{mark}</button>
  );
  return (
    <Card title="Sleep stages" info="sleepStages">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-3xl font-black tabular-nums">{fmtSleep(asleep)}</p>
          <p className="text-xs text-muted">{fmtDate(night.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtSleep(track.minutes)} in bed · {Math.min(100, Math.round((asleep / track.minutes) * 100))}% asleep</p>
        </div>
        {nights.length > 1 && <span className="flex gap-2">{arrow(i - 1, 'Earlier night', '‹')}{arrow(i + 1, 'Later night', '›')}</span>}
      </div>
      <SleepGraph track={track} />
    </Card>
  );
}
