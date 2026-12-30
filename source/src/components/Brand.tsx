/** The bolt from the app icon. */
export const Bolt = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={`flex-none fill-current ${className}`}><path d="M57 8L23 56H46L40 92L77 41H53Z" /></svg>
);

export const TAGLINE = 'Train on your biology.';

/** APEX, with the maker's line in small capitals beneath. The font size set on it sizes the name. */
export default function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col leading-none ${className}`}>
      <span className="inline-flex items-center gap-1 font-black tracking-wider uppercase italic">
        <Bolt className="h-[1em] w-[1em] text-volt" />Apex
      </span>
      <span className="mt-1 text-[0.4375rem] font-bold tracking-[0.1em] whitespace-nowrap uppercase opacity-70">Powered by Power Athlete OS</span>
    </span>
  );
}
