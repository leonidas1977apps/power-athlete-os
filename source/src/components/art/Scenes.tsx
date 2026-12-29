// The five pictures of the intro, each on a 320 by 260 canvas.
import { GuideBody } from './Guide';

const Stars = () => (
  <g fill="#fff">
    {[[30, 30, 2], [80, 60, 1.5], [250, 30, 2.5], [290, 80, 1.5], [170, 22, 1.5], [215, 66, 2], [50, 100, 1.5]].map(([x, y, r], i) => <circle key={i} className="art-twinkle" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy={y} r={r} />)}
  </g>
);
const Hills = ({ a, b }: { a: string; b: string }) => (
  <>
    <path d="M0 200Q90 150 180 195T320 180V260H0Z" fill={a} />
    <path d="M0 232Q110 196 220 228T320 222V260H0Z" fill={b} />
  </>
);
const At = ({ x, y, s = 1, children }: { x: number; y: number; s?: number; children: React.ReactNode }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;

export const SCENES = [
  {
    title: 'Hello. We are so glad you are here.',
    text: 'Getting stronger or healthier is personal. You will not be doing it on your own.',
    sky: '#2b1f63',
    art: (
      <>
        <Stars />
        <circle className="art-rise" cx="160" cy="150" r="52" fill="#ffb03a" />
        <Hills a="#5b3fa8" b="#3c2b7d" />
        <At x={52} y={80}><GuideBody who="maya" pose="wave" /></At>
        <At x={150} y={80}><GuideBody who="theo" pose="wave" /></At>
      </>
    ),
  },
  {
    title: 'Food, without the homework',
    text: 'Snap it, scan it or jot it down. We add it up and show what is left in your day.',
    sky: '#0f4c5c',
    art: (
      <>
        <Stars />
        <Hills a="#1a7a72" b="#12605c" />
        <At x={24} y={78}><GuideBody who="maya" pose="point" /></At>
        <At x={150} y={60}>
          <g className="art-float">
            <circle cx="70" cy="70" r="64" fill="#fff6e6" />
            <circle cx="70" cy="70" r="46" fill="#ffe3b0" />
            <circle cx="52" cy="56" r="20" fill="#5cbf60" />
            <circle cx="92" cy="62" r="16" fill="#ff6f61" />
            <ellipse cx="70" cy="94" rx="28" ry="17" fill="#e59a4a" />
          </g>
        </At>
      </>
    ),
  },
  {
    title: 'Training that listens to your body',
    text: 'Sore knee, cranky shoulder, short night? Your plan bends around it.',
    sky: '#7a2e4d',
    art: (
      <>
        <Stars />
        <Hills a="#b4475f" b="#8f3652" />
        <At x={96} y={76}><GuideBody who="theo" pose="cheer" /></At>
        <g className="art-float" fill="#ffd166">
          <At x={101} y={118}><rect x="-20" y="-16" width="11" height="32" rx="4" /><rect x="-9" y="-3" width="134" height="6" rx="3" /><rect x="125" y="-16" width="11" height="32" rx="4" /></At>
        </g>
        <path className="art-twinkle" d="M262 96c10-14 30-2 20 14l-20 20-20-20c-10-16 10-28 20-14z" fill="#ff8fa3" />
      </>
    ),
  },
  {
    title: 'Yours, and only yours',
    text: 'No account. Your records live on this device, and you decide if anything ever leaves it.',
    sky: '#173a70',
    art: (
      <>
        <Stars />
        <Hills a="#2a5aa0" b="#204a86" />
        <At x={34} y={78}><GuideBody who="maya" pose="care" /></At>
        <At x={170} y={66}>
          <g className="art-float">
            <path d="M60 4L112 22V70C112 108 86 132 60 142C34 132 8 108 8 70V22Z" fill="#7ee081" />
            <rect x="38" y="62" width="44" height="34" rx="8" fill="#14532d" />
            <path d="M46 62V52a14 14 0 0 1 28 0v10" fill="none" stroke="#14532d" strokeWidth="8" />
            <circle cx="60" cy="78" r="6" fill="#7ee081" />
          </g>
        </At>
      </>
    ),
  },
  {
    title: 'Ready when you are',
    text: 'A few friendly questions, about two minutes, and your plan is waiting.',
    sky: '#4a1d7a',
    art: (
      <>
        <Stars />
        <Hills a="#7b3fb3" b="#5e2c93" />
        <g>
          {[['#ffd166', 46, 70], ['#ff6f61', 268, 60], ['#7ee081', 96, 34], ['#57c7ff', 222, 40], ['#ff8fa3', 160, 56]].map(([c, x, y], i) => <rect key={i} className="art-float" style={{ animationDelay: `${i * 0.25}s` }} x={x as number} y={y as number} width="10" height="10" rx="3" fill={c as string} />)}
        </g>
        <At x={46} y={80}><GuideBody who="maya" pose="cheer" /></At>
        <At x={156} y={80}><GuideBody who="theo" pose="cheer" /></At>
      </>
    ),
  },
];
