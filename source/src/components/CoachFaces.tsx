import { useLayoutEffect, useRef } from 'react';
import { COACHES, portrait } from '../content/coaches';

/** The eight AI coaches in one swipeable row, each with a little about them. */
export default function CoachLane({ chosen, onPick }: { chosen: string; onPick: (id: string) => void }) {
  const lane = useRef<HTMLDivElement>(null);
  // Opens on the coach already chosen.
  useLayoutEffect(() => {
    const el = lane.current!;
    const card = el.querySelector<HTMLElement>('[aria-checked="true"]');
    if (card) el.scrollLeft = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
  }, []);
  return (
    <div>
      <div ref={lane} role="radiogroup" aria-label="Your coach" className="relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {COACHES.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === chosen} onClick={(e) => { onPick(c.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }} className={`flex w-[15.5rem] flex-none snap-center flex-col overflow-hidden rounded-3xl border-2 text-left ${c.id === chosen ? 'border-volt bg-volt/10' : 'border-line bg-surface text-ink'}`}>
            <img src={portrait(c)} alt="" className="aspect-[4/3] w-full object-cover object-[50%_25%]" />
            <span className="block space-y-1 p-3">
              <span className="flex items-baseline justify-between gap-2 text-lg font-black">{c.name}<span aria-hidden className={c.id === chosen ? 'text-volt' : 'invisible'}>✓</span><span className="sr-only">, {c.sex}</span></span>
              <span className="block text-xs font-bold text-volt">{c.role}</span>
              <span className="block text-sm">{c.bio}</span>
              <span className="block text-xs opacity-75">Loves: {c.loves}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs opacity-75">Swipe to meet all eight. The coaches and their stories are made up.</p>
    </div>
  );
}
