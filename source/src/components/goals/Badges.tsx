// The badge cabinet: one tile a category, showing the latest earned, with the rest a tap away.
import { useState } from 'react';
import { latest, nextTier, type Category, type Tier } from '../../engine/badges';
import { fmtDate } from '../../engine/dates';
import { Sheet } from '../Info';
import BadgeArt from './BadgeArt';
import BadgeViewer from './BadgeViewer';
import { useGoals } from './useGoals';

/** The short figure on the face of a badge. */
export const face = (c: Category, goal: number) => (c.key === 'weight' ? c.tiers[goal - 1]?.label.replace('Target: ', '').replace(' kg', '') ?? '' : String(goal));

const date = (d: string) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' });

function Progress({ c, goal }: { c: Category; goal: number }) {
  if (c.key === 'weight') return null;
  return (
    <>
      <span aria-hidden className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-raised"><span className="fab block h-full rounded-full" style={{ width: `${Math.min(100, (c.current / goal) * 100)}%` }} /></span>
      <span className="mt-1 block text-xs text-muted tabular-nums">{Math.min(c.current, goal)} of {goal} {c.unit}</span>
    </>
  );
}

function CategorySheet({ c, onPick, onClose }: { c: Category; onPick: (t: Tier) => void; onClose: () => void }) {
  return (
    <Sheet title={c.title} onClose={onClose}>
      <ul className="grid grid-cols-2 gap-3">
        {c.tiers.map((t) => (
          <li key={t.goal} className="flex flex-col items-center rounded-2xl bg-raised p-3 text-center">
            <button type="button" aria-haspopup="dialog" aria-label={`View ${t.label}`} onClick={() => onPick(t)}><BadgeArt kind={c.key} figure={face(c, t.goal)} earned={!!t.earned} /></button>
            <p className="mt-3 text-sm font-bold">{t.label}</p>
            {t.earned ? <p className="text-xs text-muted">{date(t.earned)}</p> : <div className="w-full"><Progress c={c} goal={t.goal} /></div>}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export default function Badges({ news = [] }: { news?: string[] }) {
  const { shown, goals } = useGoals();
  const [open, setOpen] = useState<Category['key'] | null>(null);
  const [viewing, setViewing] = useState<{ key: Category['key']; goal: number } | null>(null);
  const seen = shown.find((c) => c.key === viewing?.key);
  const tier = seen?.tiers.find((t) => t.goal === viewing?.goal);
  const earned = shown.reduce((n, c) => n + c.tiers.filter((t) => t.earned).length, 0);
  const picked = shown.find((c) => c.key === open);
  return (
    <section aria-label="Badges" data-find="badges" className="space-y-3">
      <header className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-lg font-black">Badges</h2>
        <p className="text-sm text-muted">{earned} earned</p>
      </header>
      <ul className="grid grid-cols-2 gap-3">
        {shown.map((c) => {
          const got = latest(c);
          const next = nextTier(c);
          const show = got ?? next ?? c.tiers[0];
          const isNew = news.some((k) => k.startsWith(`${c.key}:`));
          return (
            <li key={c.key} className="flex">
              <div className={`card flex w-full flex-col items-center rounded-3xl border bg-surface p-4 text-center ${isNew ? 'art-pop border-volt' : 'border-line'}`}>
                <h3 className="flex w-full items-center justify-between gap-2 text-sm font-bold">{c.title}{isNew && <span className="tick-pop rounded-full bg-volt px-2 py-0.5 text-xs text-on-volt">New</span>}</h3>
                <button type="button" aria-haspopup="dialog" onClick={() => setViewing({ key: c.key, goal: show.goal })} className="mt-4 flex w-full flex-col items-center">
                  <BadgeArt kind={c.key} figure={face(c, show.goal)} earned={!!got} />
                  <span className="mt-3 text-sm font-semibold">{got ? got.label : 'Not earned yet'}</span>
                  <span className="text-xs text-muted">{got ? date(got.earned!) : show.label}</span>
                </button>
                {next && <div className="mt-3 w-full border-t border-line pt-3 text-left">
                  <span className="block text-xs font-semibold">Next: {next.label}</span>
                  <Progress c={c} goal={next.goal} />
                </div>}
                <button type="button" aria-haspopup="dialog" aria-label={`Show all ${c.title} badges`} onClick={() => setOpen(c.key)} className="mt-auto min-h-11 w-full pt-3 text-xs font-bold text-volt">Show all</button>
              </div>
            </li>
          );
        })}
      </ul>
      {picked && <CategorySheet c={picked} onPick={(t) => setViewing({ key: picked.key, goal: t.goal })} onClose={() => setOpen(null)} />}
      {seen && tier && <BadgeViewer c={seen} tier={tier} figure={face(seen, tier.goal)} goals={goals} onClose={() => setViewing(null)} />}
    </section>
  );
}
