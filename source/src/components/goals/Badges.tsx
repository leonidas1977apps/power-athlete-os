// The badge cabinet: one tile a category, showing the latest earned, with the rest a tap away.
import { useState } from 'react';
import { latest, nextTier, type Category } from '../../engine/badges';
import { fmtDate } from '../../engine/dates';
import { guard } from '../../engine/targets';
import { useApp } from '../../data';
import { Sheet } from '../Info';
import BadgeArt from './BadgeArt';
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

function CategorySheet({ c, onClose }: { c: Category; onClose: () => void }) {
  return (
    <Sheet title={c.title} onClose={onClose}>
      <ul className="grid grid-cols-2 gap-3">
        {c.tiers.map((t) => (
          <li key={t.goal} className="flex flex-col items-center rounded-2xl bg-raised p-3 text-center">
            <BadgeArt kind={c.key} figure={face(c, t.goal)} earned={!!t.earned} />
            <p className="mt-2 text-sm font-bold">{t.label}</p>
            {t.earned ? <p className="text-xs text-muted">{date(t.earned)}</p> : <div className="w-full"><Progress c={c} goal={t.goal} /></div>}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export default function Badges() {
  const { list } = useGoals();
  const { state } = useApp();
  const [open, setOpen] = useState<Category['key'] | null>(null);
  // Weight stays out of sight for anyone figures are hidden from.
  const shown = list.filter((c) => !(state.profile && guard(state.profile).hideNumbers && (c.key === 'weight' || c.key === 'weighIns')));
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
          return (
            <li key={c.key} className="flex">
              <button type="button" aria-haspopup="dialog" onClick={() => setOpen(c.key)} className="card flex w-full flex-col items-center rounded-3xl border border-line bg-surface p-3 text-center">
                <span className="self-start text-sm font-bold">{c.title}</span>
                <BadgeArt kind={c.key} figure={face(c, show.goal)} earned={!!got} />
                <span className="mt-1 text-sm font-semibold">{got ? got.label : 'Not earned yet'}</span>
                <span className="text-xs text-muted">{got ? date(got.earned!) : show.label}</span>
                {next && <span className="mt-2 block w-full border-t border-line pt-2 text-left">
                  <span className="block text-xs font-semibold">Next: {next.label}</span>
                  <Progress c={c} goal={next.goal} />
                </span>}
                <span className="mt-auto self-end pt-2 text-xs font-bold text-volt">Show all</span>
              </button>
            </li>
          );
        })}
      </ul>
      {picked && <CategorySheet c={picked} onClose={() => setOpen(null)} />}
    </section>
  );
}
