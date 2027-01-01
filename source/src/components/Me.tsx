import { useState } from 'react';
import { initial, isPhoto, setMe, squarePhoto, useMe, type Figure } from '../lib/me';

const SHAPES: Record<Figure | 'plain', string> = {
  // Long hair falling to the shoulders, then the shoulders themselves.
  female: 'M50 12c-17 0-25 13-25 29 0 10-3 17-8 21 6 4 15 4 21 1v3C21 70 10 83 8 100h84c-2-17-13-30-30-34v-3c6 3 15 3 21-1-5-4-8-11-8-21 0-16-8-29-25-29Z',
  male: 'M50 14c-13 0-21 10-21 24s9 26 21 26 21-12 21-26-8-24-21-24ZM38 65C20 69 9 83 7 100h86c-2-17-13-31-31-35-7 5-17 5-24 0Z',
  plain: 'M50 14a23 23 0 1 0 0 46 23 23 0 0 0 0-46ZM50 65C27 65 10 80 7 100h86C90 80 73 65 50 65Z',
};

/** Your photo, or the silhouette with your initial. */
export function MeAvatar({ me, name, figure }: { me: string; name?: string; figure?: Figure }) {
  if (isPhoto(me)) return <img src={me} alt="" className="h-full w-full object-cover" />;
  const shape = me === 'female' || me === 'male' ? me : figure ?? 'plain';
  const letter = initial(name);
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="h-full w-full bg-raised text-muted">
      <path d={SHAPES[shape]} fill="currentColor" opacity="0.55" />
      {letter && <text x="50" y="97" textAnchor="middle" fontSize="34" fontWeight="900" className="fill-ink">{letter}</text>}
    </svg>
  );
}

/** Take or choose a photo of yourself, or have a silhouette instead. */
export default function MePicker({ name }: { name?: string }) {
  const me = useMe();
  const [error, setError] = useState('');
  const take = async (file?: File) => {
    if (!file) return;
    try {
      setMe(await squarePhoto(file));
      setError('');
    } catch {
      setError('That picture could not be saved. Try another one.');
    }
  };
  const pick = (label: string, capture?: 'user') => (
    <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line px-3 text-center text-sm font-bold focus-within:ring-2 focus-within:ring-volt">
      {label}
      <input type="file" accept="image/*" capture={capture} className="sr-only" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
  return (
    <div className="space-y-3">
      <div className="mx-auto h-28 w-28 overflow-hidden rounded-full border-2 border-volt"><MeAvatar me={me} name={name} /></div>
      <div className="grid grid-cols-2 gap-2">{pick('Take a photo', 'user')}{pick('Choose a photo')}</div>
      <p id="silhouette-label" className="text-sm font-bold">Or use a silhouette{initial(name) && ' with your initial'}</p>
      <div role="radiogroup" aria-labelledby="silhouette-label" className="grid grid-cols-2 gap-2">
        {(['female', 'male'] as const).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={me === f} onClick={() => { setMe(f); setError(''); }} className={`flex flex-col items-center gap-1 rounded-2xl border p-2 ${me === f ? 'border-volt bg-volt/10' : 'border-line bg-surface'}`}>
            <span className="h-16 w-16 overflow-hidden rounded-full"><MeAvatar me={f} name={name} /></span>
            <span className="text-sm font-bold">{f === 'female' ? 'Female' : 'Male'}{me === f && ' ✓'}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="font-semibold text-warn">▲ {error}</p>}
      <p className="text-xs text-muted">Your photo stays on this device. It is never sent anywhere and is not part of backups.</p>
    </div>
  );
}
