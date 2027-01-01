import { COACHES, portrait } from '../content/coaches';

/** All eight AI coaches, two to a row. */
export default function CoachGrid({ chosen, onPick }: { chosen: string; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Your coach" className="grid grid-cols-2 gap-2">
      {COACHES.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={c.id === chosen} onClick={() => onPick(c.id)} className={`relative overflow-hidden rounded-2xl border-2 ${c.id === chosen ? 'border-volt' : 'border-transparent'}`}>
          <img src={portrait(c)} alt="" className="aspect-square w-full object-cover" />
          <span className="absolute bottom-1.5 left-2.5 text-base font-black text-white [text-shadow:0_1px_4px_#000]">{c.name}{c.id === chosen && ' ✓'}<span className="sr-only">, {c.sex}</span></span>
        </button>
      ))}
    </div>
  );
}
