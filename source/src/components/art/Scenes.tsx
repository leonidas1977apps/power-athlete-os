// The five pictures of the intro, each on a 320 by 260 canvas.
import { GuideBody } from './Guide';

const VOLT = '#c8f135';

/** A gym floor in one-point perspective, with a slanted band of light behind. */
const Stage = ({ glow }: { glow: string }) => (
  <>
    <rect width="320" height="260" fill="#10151f" />
    <path d="M120 0H215L135 260H40Z" fill={glow} opacity="0.2" />
    <path d="M232 0H262L182 260H152Z" fill={glow} opacity="0.12" />
    <path d="M0 232H320V260H0Z" fill="#0a0d12" />
    <path d="M0 232H320" stroke={glow} strokeWidth="2" opacity="0.7" />
    <path d="M40 260L90 232M160 260V232M280 260L230 232" stroke={glow} opacity="0.3" />
  </>
);
const At = ({ x, y, s = 1, children }: { x: number; y: number; s?: number; children: React.ReactNode }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;

export const SCENES = [
  {
    title: 'Your biology is the baseline',
    text: 'Generic plans ignore your food reactions, injury history and the night you just had. This one starts with you.',
    sky: 'linear-gradient(170deg,#1c2436,#0a0d12 70%)',
    art: (
      <>
        <Stage glow={VOLT} />
        <At x={14} y={24} s={1.4}><GuideBody who="maya" /></At>
        <At x={138} y={24} s={1.4}><GuideBody who="theo" /></At>
      </>
    ),
  },
  {
    title: 'Thirty seconds, then you know',
    text: 'A quick check-in turns sleep, soreness and stress into a clear call on what to eat and how hard to train.',
    sky: 'linear-gradient(170deg,#0f3b3a,#0a0d12 70%)',
    art: (
      <>
        <Stage glow="#2fc4b2" />
        <At x={14} y={33} s={1.35}><GuideBody who="maya" pose="point" /></At>
        <g className="art-float">
          <rect x="178" y="52" width="120" height="138" rx="16" fill="#1d2530" stroke="#2b3544" />
          {[['Sleep', 84], ['Recovery', 62], ['Fuel', 74]].map(([label, w], i) => (
            <g key={label} transform={`translate(192 ${74 + i * 34})`}>
              <text fill="#f3f6fa" fontSize="11" fontWeight="700">{label}</text>
              <rect y="7" width="92" height="7" rx="3.5" fill="#0a0d12" />
              <rect y="7" width={w} height="7" rx="3.5" fill={VOLT} />
            </g>
          ))}
        </g>
      </>
    ),
  },
  {
    title: 'It adapts when life does',
    text: 'Travel, poor sleep, a niggle: the session changes, and easy weeks and diet breaks are built in.',
    sky: 'linear-gradient(170deg,#4a1d22,#0a0d12 70%)',
    art: (
      <>
        <Stage glow="#ff5a4f" />
        <At x={76} y={33} s={1.35}><GuideBody who="theo" pose="cheer" /></At>
        {/* The bar sits in the hands of the cheer pose. */}
        <g className="art-bob" fill="#e9edf5">
          <rect x="84" y="52" width="146" height="5" rx="2.5" />
          {[74, 86, 222, 234].map((x, i) => <rect key={x} x={x} y={i === 0 || i === 3 ? 40 : 34} width="10" height={i === 0 || i === 3 ? 29 : 41} rx="3" fill={i === 0 || i === 3 ? '#8b96aa' : VOLT} />)}
        </g>
      </>
    ),
  },
  {
    title: 'Private by design',
    text: 'No account and no subscription. Your records stay on this device unless you choose to send something.',
    sky: 'linear-gradient(170deg,#172c55,#0a0d12 70%)',
    art: (
      <>
        <Stage glow="#57a5ff" />
        <At x={22} y={33} s={1.35}><GuideBody who="maya" pose="care" /></At>
        <At x={170} y={62}>
          <g className="art-float">
            <path d="M60 4L112 22V70C112 108 86 132 60 142C34 132 8 108 8 70V22Z" fill="#1d2530" stroke={VOLT} strokeWidth="4" />
            <rect x="38" y="62" width="44" height="34" rx="6" fill={VOLT} />
            <path d="M46 62V52a14 14 0 0 1 28 0v10" fill="none" stroke={VOLT} strokeWidth="7" />
            <circle cx="60" cy="78" r="6" fill="#0a0d12" />
          </g>
        </At>
      </>
    ),
  },
  {
    title: 'Evidence over ego',
    text: 'Consistency and recovery beat punishment. Build something that lasts years, not weeks.',
    sky: 'linear-gradient(170deg,#2c3a12,#0a0d12 70%)',
    art: (
      <>
        <Stage glow={VOLT} />
        <path className="art-twinkle" d="M183 20L139 92H167L157 148L205 70H177Z" fill={VOLT} />
        <At x={-2} y={33} s={1.35}><GuideBody who="maya" pose="cheer" /></At>
        <At x={160} y={33} s={1.35}><GuideBody who="theo" pose="cheer" /></At>
      </>
    ),
  },
];
