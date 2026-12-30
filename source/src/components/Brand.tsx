/** The bolt from the app icon. */
export const Bolt = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 100 100" aria-hidden className={`flex-none fill-current ${className}`}><path d="M57 8L23 56H46L40 92L77 41H53Z" /></svg>
);

export const TAGLINE = 'Train on your biology.';

export default function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-black tracking-wide uppercase italic ${className}`}>
      <Bolt className="h-5 w-5 text-volt" />Power Athlete OS
    </span>
  );
}
