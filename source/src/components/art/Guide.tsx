// Our two guides: athletes drawn in flat colour. Original characters.
import { portrait } from '../../content/coaches';
import { aiCoach } from '../../lib/coach';
import { prefs, type GuideName } from '../../lib/prefs';

export const GUIDES: Record<GuideName, { name: string; skin: string; hair: string; top: string; bottom: string; accent: string }> = {
  maya: { name: 'Maya', skin: '#b97a56', hair: '#2a1b16', top: '#c8f135', bottom: '#46517e', accent: '#ff5a4f' },
  theo: { name: 'Theo', skin: '#e2a67f', hair: '#4a2b1c', top: '#2fc4b2', bottom: '#46517e', accent: '#c8f135' },
};

export const SHADES: [name: string, hex: string][] = [
  ['Deep brown', '#3b2219'], ['Dark brown', '#5a3425'], ['Brown', '#7a4a30'], ['Warm brown', '#99603f'], ['Tan', '#b97a56'],
  ['Honey', '#cf9468'], ['Peach', '#e2a67f'], ['Light peach', '#efc8a0'], ['Pale yellow', '#f6dfb6'], ['Pale pink', '#f9d9d0'],
];
/** On deep shades dark eyes and lips would disappear, so they are drawn lighter. */
const isDeep = (hex: string) => parseInt(hex.slice(1, 3), 16) < 0x90;

export type Pose = 'wave' | 'point' | 'cheer' | 'rest' | 'care';

// Elbow and hand, measured out from the shoulder (positive is away from the body).
type Arm = [ex: number, ey: number, hx: number, hy: number];
const DOWN: Arm = [5, 21, 6, 41];
const HIP: Arm = [14, 18, 0, 31];
const UP: Arm = [13, -5, 14, -29];
const ARMS: Record<Pose, [left: Arm, right: Arm]> = {
  rest: [DOWN, HIP],
  wave: [HIP, [15, 7, 18, -16]],
  point: [HIP, [13, 13, 31, 3]],
  cheer: [UP, UP],
  care: [[6, 20, -12, 11], DOWN],
};

const Limb = ({ d, colour, width }: { d: string; colour: string; width: number }) => <path d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
const Shoe = ({ x, side, accent }: { x: number; side: 1 | -1; accent: string }) => (
  <g transform={`translate(${x} 144) scale(${side} 1)`}>
    <path d="M-5-2H4Q8 2 13 4Q15 8 11 9H-6Q-7 3-5-2Z" fill="#f3f6fa" />
    <path d="M-6 7H13" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
  </g>
);

/** A figure on a 120 by 160 grid. Use inside an <svg>, or as <Guide> on its own. */
export function GuideBody({ who, pose = 'rest', skin }: { who: GuideName; pose?: Pose; skin?: string }) {
  const g = { ...GUIDES[who], ...(skin && { skin }) };
  const deep = isDeep(g.skin);
  const woman = who === 'maya';
  const shoulder = woman ? 12.5 : 16;
  const arm = (side: 1 | -1, [ex, ey, hx, hy]: Arm) => {
    const sx = 60 + side * shoulder;
    const elbow = [sx + side * ex, 46 + ey];
    const hand = [sx + side * hx, 46 + hy];
    return (
      <>
        <Limb d={`M${sx} 46L${elbow}`} colour={g.skin} width={woman ? 6.5 : 8.5} />
        <g className={pose === 'wave' && side === 1 ? 'art-wave' : undefined} style={{ transformOrigin: `${elbow[0]}px ${elbow[1]}px` }}>
          <Limb d={`M${elbow}L${hand}`} colour={g.skin} width={woman ? 5 : 6.5} />
          <circle cx={hand[0]} cy={hand[1]} r={woman ? 3.4 : 4.1} fill={g.skin} />
        </g>
      </>
    );
  };
  return (
    <g>
      <ellipse cx="60" cy="153" rx="28" ry="4" fill="#000" opacity="0.28" />
      <g className="art-bob">
        {woman && <path d="M67 12Q86 14 82 34Q80 44 86 52Q70 50 71 34Z" fill={g.hair} />}
        {([1, -1] as const).map((side) => {
          const hip = 60 + side * 6;
          const knee = 60 + side * 9;
          const ankle = 60 + side * 11;
          return woman ? (
            <g key={side}>
              <Limb d={`M${hip} 80L${knee} 112`} colour={g.bottom} width={12} />
              <Limb d={`M${knee} 112L${ankle} 141`} colour={g.bottom} width={8} />
              {/* Leg warmers */}
              <Limb d={`M${60 + side * 9.6} 120L${ankle - side * 0.2} 139`} colour="#e9edf5" width={11.5} />
              <path d={`M${60 + side * 9.8 - 5} 124h10M${60 + side * 10.2 - 5} 130h10M${60 + side * 10.6 - 5} 136h10`} stroke={g.accent} strokeWidth="1.4" />
              <Shoe x={ankle} side={side} accent={g.accent} />
            </g>
          ) : (
            <g key={side}>
              <Limb d={`M${hip} 90L${knee} 113L${ankle} 142`} colour={g.skin} width={9} />
              <Limb d={`M${ankle - side * 0.5} 134L${ankle} 141`} colour="#e9edf5" width={9.5} />
              <Shoe x={ankle} side={side} accent={g.accent} />
            </g>
          );
        })}
        {woman ? (
          <>
            <path d="M51 68H69Q75 76 73 90L61 92L60 86L59 92L47 90Q45 76 51 68Z" fill={g.bottom} />
            <path d="M52 39Q60 37 68 39L74 47Q68 52 69 58L67 72H53L51 58Q52 52 46 47Z" fill={g.skin} />
            <path d="M52 39L55 39Q60 50 65 39L68 39Q68 48 72 50Q68 54 69 59L67 73H53L51 59Q52 54 48 50Q52 48 52 39Z" fill={g.top} />
            <path d="M52.5 71H67.5" stroke={g.accent} strokeWidth="2.6" />
          </>
        ) : (
          <>
            <path d="M46 72H74L76 102L63 103L60 88L57 103L44 102Z" fill={g.bottom} />
            <path d="M47 76L45.5 100M73 76L74.5 100" stroke={g.accent} strokeWidth="2" />
            <path d="M51 38Q60 36 69 38L79 45Q76 52 72 55L71 77H49L48 55Q44 52 41 45Z" fill={g.skin} />
            <path d="M50 39L54 38Q60 50 66 38L70 39Q69 50 73 53L71 77H49L47 53Q51 50 50 39Z" fill={g.top} />
            <path d="M49 74H71" stroke="#1d2540" strokeWidth="3" />
          </>
        )}
        {arm(-1, ARMS[pose][0])}
        {arm(1, ARMS[pose][1])}
        <path d="M56 30H64V40Q60 43 56 40Z" fill={g.skin} />
        <ellipse cx="60" cy="22" rx={woman ? 10 : 10.5} ry="12" fill={g.skin} />
        {woman ? (
          <>
            <path d="M49.5 24Q47 8 60 9Q74 8 70.5 24Q69 15 65 13Q58 18 49.5 24Z" fill={g.hair} />
            <path d="M50 17Q60 11.5 70 17" fill="none" stroke={g.accent} strokeWidth="3.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M49.5 21Q46 8 59 8Q74 6 70.5 21Q69 14 66 14Q58 17 52 15Q50 17 49.5 21Z" fill={g.hair} />
            <path d="M52 28Q60 37 68 28Q66 34.5 60 34.5Q54 34.5 52 28Z" fill={g.hair} opacity="0.35" />
          </>
        )}
        <path d="M53.5 20.5l4-.6M62.500 19.9l4 .6" stroke={g.hair} strokeWidth="1.3" strokeLinecap="round" />
        {deep && <path d="M55.8 23.4h.01M64.2 23.4h.01" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />}
        <g className="art-blink" fill="#1d1a2e">
          <circle cx="55.8" cy="23.4" r="1.25" />
          <circle cx="64.2" cy="23.4" r="1.25" />
        </g>
        <path d={pose === 'cheer' ? 'M56 28.5Q60 33 64 28.5' : 'M57 29.5Q60 31.2 63 29.5'} fill="none" stroke={deep ? '#e8958a' : '#5a2a2a'} strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** Your buddy wears the shade you picked. A silhouette is shown before one is picked. */
export default function Guide({ who, pose, className = 'h-32 w-24', skin = prefs.skin(), silhouette = false }: { who: GuideName; pose?: Pose; className?: string; skin?: string; silhouette?: boolean }) {
  // In the Enhanced journey the AI coach's picture stands wherever the drawn buddy would.
  const ai = aiCoach();
  if (ai) return <img src={portrait(ai)} alt={ai.name} className={`flex-none rounded-2xl object-cover ${className}`} />;
  return (
    <svg viewBox="0 0 120 160" role="img" aria-label={GUIDES[who].name} className={`flex-none ${silhouette ? 'silhouette text-muted' : ''} ${className}`}>
      <GuideBody who={who} pose={pose} skin={skin} />
    </svg>
  );
}

/** The guide with something to say. */
export function GuideSays({ who, pose, children }: { who: GuideName; pose?: Pose; children: React.ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <Guide who={who} pose={pose} className="h-32 w-24" />
      <div className="art-pop mb-3 flex-1 rounded-2xl rounded-bl-none bg-raised p-3 text-sm" role="status">
        <p className="text-xs font-bold text-volt">{aiCoach()?.name ?? GUIDES[who].name}</p>
        {children}
      </div>
    </div>
  );
}
