import Brand from '../components/Brand';
import { GuideBody } from '../components/art/Guide';
import { COACHES, portrait } from '../content/coaches';
import type { Journey } from '../lib/prefs';

const CARD = 'block w-full rounded-3xl border border-white/15 bg-white/5 p-4 text-left';

/** The very first screen: which kind of coach to have. It changes nothing that has been recorded. */
export default function ChooseJourney({ onChoose }: { onChoose: (j: Journey) => void }) {
  return (
    <main className="min-h-dvh bg-[#0a0d12] text-white">
      <div className="mx-auto max-w-xl space-y-4 px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="text-center"><Brand className="items-center text-4xl" /></div>
        <h1 className="text-center text-2xl font-black">Choose your experience</h1>
        <button type="button" onClick={() => onChoose('classic')} className={CARD}>
          <span aria-hidden className="flex justify-center gap-4">
            {(['maya', 'theo'] as const).map((who) => <svg key={who} viewBox="0 0 120 160" className="h-32 w-24"><GuideBody who={who} pose="wave" /></svg>)}
          </span>
          <span className="mt-2 block text-xl font-black">Classic</span>
          <span className="block text-sm text-white/75">Maya or Theo, our illustrated training buddies.</span>
        </button>
        <button type="button" onClick={() => onChoose('enhanced')} className={CARD}>
          <span aria-hidden className="grid grid-cols-4 gap-1.5">
            {COACHES.map((c) => <img key={c.id} src={portrait(c)} alt="" className="aspect-square w-full rounded-xl object-cover" />)}
          </span>
          <span className="mt-2 block text-xl font-black">Enhanced</span>
          <span className="block text-sm text-white/75">A lifelike AI coach of your choice. They are computer-generated, not real people.</span>
        </button>
        <p className="text-center text-xs text-white/60">The app and your records are the same either way. You can switch later in your account.</p>
      </div>
    </main>
  );
}
