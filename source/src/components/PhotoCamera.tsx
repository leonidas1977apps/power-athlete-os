import { useEffect, useMemo, useRef, useState } from 'react';
import { mainCamera, rearCameras, savedCamera } from '../lib/camera';
import type { Photo } from '../types';

type Pose = NonNullable<Photo['pose']>;
const WIDTH = 900;
const HEIGHT = 1200;

// Drawn on a 300 by 400 frame, the same shape as the saved picture: head near the top line, feet on the bottom one.
const OUTLINE: Record<Pose, string> = {
  front: 'M150 30c-15 0-25 12-25 28 0 12 6 22 13 27v9c-16 4-34 9-40 20-7 14-9 44-13 70-2 14-8 34-9 44 0 8 10 9 13 2 5-14 11-30 13-44l10-46c3 20 6 34 7 46-3 18-8 34-7 60 1 30 8 52 8 72 0 16-2 38 0 50-6 6-14 8-12 12h28c3-3 2-10 2-16 1-22 7-44 7-62 0-16 3-44 5-60 2 16 5 44 5 60 0 18 6 40 7 62 0 6-1 13 2 16h28c2-4-6-6-12-12 2-12 0-34 0-50 0-20 7-42 8-72 1-26-4-42-7-60 1-12 4-26 7-46l10 46c2 14 8 30 13 44 3 7 13 6 13-2-1-10-7-30-9-44-4-26-6-56-13-70-6-11-24-16-40-20v-9c7-5 13-15 13-27 0-16-10-28-25-28z',
  side: 'M152 30c-17 0-28 13-27 30l-6 12c-2 3 1 5 5 5 1 8 6 13 14 14v7c-9 8-15 22-16 42-1 16 5 30 6 44 0 16-7 28-5 48 2 24 10 44 11 66 1 20-2 48 1 66-2 8-18 10-18 16 0 5 20 5 42 3 5-1 3-10 1-16 0-22 8-48 7-70-1-18 2-28 6-48 5-24 8-40 3-60-3-14-1-24 2-40 5-30 1-48-18-58v-8c10-6 16-18 16-28 0-14-9-25-24-25z',
};

/** A live view with a body outline and your last photo faintly over it, so each check-in is framed the same way. */
export default function PhotoCamera({ photos, onPhoto, onUsePhone, onClose }: { photos: Photo[]; onPhoto: (image: Blob, pose: Pose) => void; onUsePhone: () => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [pose, setPose] = useState<Pose>('front');
  const [front, setFront] = useState(true);
  const [ghost, setGhost] = useState(true);
  const [wait, setWait] = useState(10);
  const [left, setLeft] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Only a photo taken for the same pose is worth lining up with.
  const last = [...photos].reverse().find((p) => p.pose === pose);
  const lastUrl = useMemo(() => (last ? URL.createObjectURL(last.image) : ''), [last?.id]);
  useEffect(() => () => { if (lastUrl) URL.revokeObjectURL(lastUrl); }, [lastUrl]);

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | undefined;
    setReady(false);
    (async () => {
      const open = (v: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video: { ...v, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      try {
        if (front) stream = await open({ facingMode: 'user' });
        else {
          stream = await open({ facingMode: 'environment' });
          const best = savedCamera() ?? mainCamera(await rearCameras());
          if (best && best !== stream.getVideoTracks()[0]?.getSettings().deviceId) {
            stream.getTracks().forEach((t) => t.stop());
            stream = await open({ deviceId: { exact: best } }).catch(() => open({ facingMode: 'environment' }));
          }
        }
        if (closed) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play().catch(() => {});
        setFailed(false);
      } catch {
        if (!closed) setFailed(true);
      }
    })();
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [front]);

  const capture = () => {
    const v = video.current!;
    // The same middle crop the preview shows.
    const scale = Math.max(WIDTH / v.videoWidth, HEIGHT / v.videoHeight);
    const w = WIDTH / scale;
    const h = HEIGHT / scale;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.getContext('2d')!.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, WIDTH, HEIGHT);
    canvas.toBlob((b) => b && onPhoto(b, pose), 'image/jpeg', 0.85);
  };

  useEffect(() => {
    if (left == null) return;
    if (left === 0) { setLeft(null); capture(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [onClose]);

  const chip = (on: boolean, label: string, click: () => void) => (
    <button type="button" aria-pressed={on} onClick={click} className={`min-h-11 rounded-full px-4 text-sm font-bold ${on ? 'bg-[#c8f135] text-[#0a0d12]' : 'bg-white/15'}`}>{label}</button>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Check-in camera" className="fixed inset-0 z-[70] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <div className="flex gap-2">{chip(pose === 'front', 'Front', () => setPose('front'))}{chip(pose === 'side', 'Side', () => setPose('side'))}</div>
        <button type="button" aria-label="Close camera" onClick={onClose} className="h-11 w-11 rounded-full bg-white/15 text-xl">✕</button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2 [container-type:size]">
        <div className="relative aspect-[3/4] w-[min(100cqw,75cqh)] overflow-hidden rounded-2xl bg-[#111]">
          {/* Mirrored like a mirror when facing you; the saved picture is not mirrored. */}
          <div className={`absolute inset-0 ${front ? '-scale-x-100' : ''}`}>
            <video ref={video} muted playsInline onPlaying={() => setReady(true)} className="h-full w-full object-cover" />
            {ghost && lastUrl && <img src={lastUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />}
            <svg viewBox="0 0 300 400" aria-hidden className="absolute inset-0 h-full w-full" fill="none">
              <path d={OUTLINE[pose]} stroke="#c8f135" strokeWidth="2" strokeDasharray="6 5" />
              <path d="M60 30H240M60 372H240" stroke="#fff" strokeOpacity="0.5" />
            </svg>
          </div>
          {left != null && <p role="status" className="absolute inset-0 flex items-center justify-center text-8xl font-black [text-shadow:0_2px_8px_#000]">{left}</p>}
          {failed && <p role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center">The camera could not be opened here. Check the permission, or use your phone’s camera below.</p>}
        </div>
      </div>
      <div className="space-y-2 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <p className="text-center text-xs text-white/75">Prop the phone upright at waist height. Step back until your head and feet meet the two lines.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {[3, 10].map((s) => <span key={s}>{chip(wait === s, `${s} s timer`, () => setWait(s))}</span>)}
          {chip(!front, 'Back camera', () => setFront(!front))}
          {lastUrl && chip(ghost, 'Last photo', () => setGhost(!ghost))}
        </div>
        {failed
          ? <button type="button" onClick={onUsePhone} className="min-h-13 w-full rounded-full bg-[#c8f135] font-black text-[#0a0d12]">Use phone camera</button>
          : <button type="button" disabled={!ready} onClick={() => setLeft(left == null ? wait : null)} className="min-h-13 w-full rounded-full bg-[#c8f135] font-black text-[#0a0d12] disabled:opacity-40">{left == null ? 'Take photo' : 'Cancel'}</button>}
      </div>
    </div>
  );
}
