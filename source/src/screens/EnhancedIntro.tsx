import { useEffect, useRef, useState } from 'react';
import CoachGrid from '../components/CoachFaces';
import Icon from '../components/Icons';
import { COACHES, HOST, portrait } from '../content/coaches';
import { prefs } from '../lib/prefs';

/* The moving picture is only in builds made with VITE_COACH_INTRO=1. Without it, a still portrait speaks. */
const SRC = __COACH_INTRO__ ? './coach/coach-intro.mp4' : './coach/intro.m4a';
const POSTER = __COACH_INTRO__ ? './coach/poster.jpg' : portrait(HOST);
const CTA = 'min-h-13 w-full rounded-full bg-linear-to-br from-[#c8f135] to-[#3fe0b6] text-base font-black text-[#0a0d12]';

/** The Enhanced journey's welcome: Mia introduces the app, then the person keeps her or picks another. Nothing plays until tapped. */
export default function EnhancedIntro({ onDone }: { onDone: () => void }) {
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState(() => prefs.aiCoach() || HOST.id);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [caption, setCaption] = useState('');
  const [done, setDone] = useState(0);

  // The captions are drawn under the picture, where they cannot cover the face or the logo.
  useEffect(() => {
    const track = video.current?.textTracks[0];
    if (!track) return;
    track.mode = 'hidden';
    const show = () => setCaption((track.activeCues?.[0] as VTTCue | undefined)?.text ?? '');
    track.addEventListener('cuechange', show);
    return () => track.removeEventListener('cuechange', show);
  }, [choosing]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => setFailed(true));
    else v.pause();
  };

  const keep = (id: string) => { video.current?.pause(); prefs.setAiCoach(id); onDone(); };
  const skip = <button type="button" onClick={() => keep(chosen)} className="min-h-11 rounded-full bg-white/15 px-4 text-sm font-bold">Skip</button>;
  const badge = <p className="rounded-full border border-white/25 px-3 py-1 text-xs font-bold">AI-generated coach</p>;
  const name = COACHES.find((c) => c.id === chosen)?.name ?? HOST.name;

  if (choosing) {
    return (
      <main className="min-h-dvh bg-[#1a1c21] text-white">
        <div className="mx-auto max-w-xl space-y-3 px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <div className="flex min-h-11 items-center justify-between gap-2">{badge}{skip}</div>
          <div><h1 className="text-3xl font-black tracking-tight">Pick your coach</h1><p className="text-sm text-white/75">The one you will see each day.</p></div>
          <CoachGrid chosen={chosen} onPick={setChosen} />
          <div className="sticky bottom-0 bg-[#1a1c21] pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <button type="button" onClick={() => keep(chosen)} className={CTA}>Train with {name}</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#1a1c21] text-white">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="flex min-h-11 items-center justify-between gap-2">{badge}{skip}</div>

        <div className="relative my-auto py-3">
          <video
            ref={video} src={SRC} poster={POSTER} playsInline preload="auto" muted={muted}
            aria-label={`${HOST.name}, an AI coach, introduces Apex`} onClick={toggle} onError={() => setFailed(true)}
            onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onEnded={() => setEnded(true)}
            onTimeUpdate={(e) => setDone(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
            className="aspect-square w-full rounded-3xl object-cover"
          >
            <track kind="captions" srcLang="en-GB" label="English" src="./coach/intro.vtt" default />
          </video>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-[#c8f135]" style={{ width: `${done * 100}%` }} /></div>
        </div>

        <p className="mb-4 flex min-h-16 items-center justify-center text-center text-lg font-bold">
          {failed ? 'The intro could not be played. You can carry on without it.' : caption}
        </p>

        <div className="flex items-center gap-2">
          <button type="button" onClick={toggle} disabled={failed} className="min-h-13 flex-1 rounded-full bg-white/15 text-base font-black disabled:opacity-40">
            {playing ? 'Pause' : ended ? 'Play again' : 'Play with sound'}
          </button>
          <button type="button" aria-label={muted ? 'Turn sound on' : 'Mute'} aria-pressed={muted} onClick={() => setMuted(!muted)} className="flex h-13 w-13 items-center justify-center rounded-full bg-white/15">
            <Icon name={muted ? 'muted' : 'sound'} className="h-5 w-5" />
          </button>
        </div>
        <button type="button" onClick={() => keep(HOST.id)} className={`mt-2 ${CTA}`}>Keep {HOST.name}</button>
        <button type="button" onClick={() => { video.current?.pause(); setCaption(''); setPlaying(false); setEnded(false); setDone(0); setChoosing(true); }} className="mt-2 min-h-13 w-full rounded-full bg-white/15 text-base font-black">Choose another coach</button>
      </div>
    </main>
  );
}
