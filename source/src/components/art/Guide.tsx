// Our two guides, drawn in flat colour with no outlines. Original characters.
import type { GuideName } from '../../lib/prefs';

export const GUIDES: Record<GuideName, { name: string; skin: string; hair: string; top: string; legs: string }> = {
  maya: { name: 'Maya', skin: '#b97a56', hair: '#33204a', top: '#ff6f61', legs: '#3a3f8f' },
  theo: { name: 'Theo', skin: '#eab48f', hair: '#8a3b22', top: '#17a398', legs: '#2f3b63' },
};

export type Pose = 'wave' | 'point' | 'cheer' | 'rest' | 'care';

// Each arm is a curve from the shoulder to the hand.
const ARMS: Record<Pose, [left: [string, number, number], right: [string, number, number]]> = {
  rest: [['M42 82Q30 96 32 112', 32, 112], ['M78 82Q90 96 88 112', 88, 112]],
  wave: [['M42 82Q30 96 32 112', 32, 112], ['M78 82Q100 80 100 54', 100, 54]],
  point: [['M42 82Q30 96 32 112', 32, 112], ['M78 84Q94 86 108 74', 108, 74]],
  cheer: [['M42 82Q20 76 18 52', 18, 52], ['M78 82Q100 76 102 52', 102, 52]],
  care: [['M42 82Q34 102 56 98', 56, 98], ['M78 82Q92 96 88 112', 88, 112]],
};

/** A figure on a 120 by 160 grid. Use inside an <svg>, or as <GuideFigure> on its own. */
export function GuideBody({ who, pose = 'rest' }: { who: GuideName; pose?: Pose }) {
  const g = GUIDES[who];
  const [left, right] = ARMS[pose];
  const arm = ([d, x, y]: [string, number, number]) => (
    <>
      <path d={d} fill="none" stroke={g.top} strokeWidth="11" strokeLinecap="round" />
      <circle cx={x} cy={y} r="7" fill={g.skin} />
    </>
  );
  return (
    <g>
      <ellipse cx="60" cy="153" rx="30" ry="5" fill="#000" opacity="0.18" />
      <g className="art-bob">
        <rect x="46" y="112" width="12" height="38" rx="6" fill={g.legs} />
        <rect x="62" y="112" width="12" height="38" rx="6" fill={g.legs} />
        <rect x="42" y="144" width="18" height="9" rx="4.5" fill="#ffd166" />
        <rect x="60" y="144" width="18" height="9" rx="4.5" fill="#ffd166" />
        {arm(left)}
        <g className={pose === 'wave' ? 'art-wave' : undefined}>{arm(right)}</g>
        {who === 'maya' && <circle cx="60" cy="13" r="13" fill={g.hair} />}
        <rect x="38" y="70" width="44" height="50" rx="20" fill={g.top} />
        <rect x="54" y="62" width="12" height="14" rx="5" fill={g.skin} />
        <circle cx="60" cy="42" r="28" fill={g.skin} />
        {who === 'maya'
          ? <path d="M31 46C28 8 92 8 89 46C84 30 72 26 66 20C58 32 44 36 33 36Z" fill={g.hair} />
          : <path d="M32 40C28 6 80 4 90 24C96 34 90 40 88 42C84 28 70 30 58 26C50 34 40 30 34 44Z" fill={g.hair} />}
        <g className="art-blink" fill="#1d1a2e">
          <circle cx="50" cy="45" r="3.4" />
          <circle cx="70" cy="45" r="3.4" />
        </g>
        <circle cx="43" cy="53" r="4.5" fill="#ff5d73" opacity="0.35" />
        <circle cx="77" cy="53" r="4.5" fill="#ff5d73" opacity="0.35" />
        <path d={pose === 'cheer' ? 'M50 54Q60 68 70 54Z' : 'M51 55Q60 63 69 55'} fill={pose === 'cheer' ? '#5a1f33' : 'none'} stroke="#5a1f33" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </g>
  );
}

export default function Guide({ who, pose, className = 'h-32 w-24' }: { who: GuideName; pose?: Pose; className?: string }) {
  return (
    <svg viewBox="0 0 120 160" role="img" aria-label={GUIDES[who].name} className={`flex-none ${className}`}>
      <GuideBody who={who} pose={pose} />
    </svg>
  );
}

/** The guide with something to say. */
export function GuideSays({ who, pose, children }: { who: GuideName; pose?: Pose; children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Guide who={who} pose={pose} className="h-24 w-[4.5rem]" />
      <div className="art-pop mb-3 flex-1 rounded-2xl rounded-bl-none bg-raised p-3 text-sm" role="status">
        <p className="text-xs font-bold text-volt">{GUIDES[who].name}</p>
        {children}
      </div>
    </div>
  );
}
