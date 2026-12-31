/** A small trend line. The dashed line is the target, and is kept inside the picture. */
export default function Spark({ points, target, label, className = '' }: { points: number[]; target?: number; label: string; className?: string }) {
  if (points.length < 2) return null;
  const all = target ? [...points, target] : points;
  const min = Math.min(...all);
  const range = Math.max(...all) - min || 1;
  const y = (v: number) => 37 - ((v - min) / range) * 34;
  const x = (i: number) => 4 + (i / (points.length - 1)) * 112;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 120 40" width="120" height="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={`flex-none ${className}`}>
      {target && <line x1="4" x2="116" y1={y(target)} y2={y(target)} className="text-muted" strokeWidth="1" strokeDasharray="3 4" />}
      <path d={points.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')} strokeWidth="2.5" />
      <circle cx={x(points.length - 1)} cy={y(points[points.length - 1])} r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}
