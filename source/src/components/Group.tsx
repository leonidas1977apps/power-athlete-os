import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icons';

/** A card of related questions in setup, marked with the colour of what it is about. */
export default function Group({ icon, tone, title, children }: { icon: IconName; tone: string; title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3 rounded-3xl border border-line bg-surface p-4">
      <h2 className={`flex items-center gap-2 text-sm font-bold ${tone}`}><Icon name={icon} className="h-4 w-4" />{title}</h2>
      {children}
    </section>
  );
}
