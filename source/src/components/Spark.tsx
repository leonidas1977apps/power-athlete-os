/** The small trend line in the top right of a card: just the shape of the last few readings. */
export default function Spark({ points, label, className = '' }: { points: number[]; label: string; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${(i / (points.length - 1)) * 87 + 1.5} ${27 - ((v - min) / range) * 24}`).join(' ');
  return (
    <svg role="img" aria-label={label} viewBox="0 0 90 30" width="90" height="30" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`flex-none self-start ${className}`}>
      <path d={d} />
    </svg>
  );
}
