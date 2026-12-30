import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Info';
import { Button } from './ui';
import { mainCamera, rearCameras, saveCamera, savedCamera } from '../lib/camera';

/** A live camera inside the app, opened the same way as the barcode scanner, so no file browser gets in the way. */
export default function FoodCamera({ onPhoto, onLibrary, onClose }: { onPhoto: (file: File) => void; onLibrary: () => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [note, setNote] = useState('Starting the camera…');
  const [ready, setReady] = useState(false);
  const [lenses, setLenses] = useState<{ deviceId: string }[]>([]);
  const [lens, setLens] = useState(savedCamera);
  const inUse = useRef('');

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | null = null;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    setReady(false);
    (async () => {
      try {
        const start = async (id?: string) => {
          stop();
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : { facingMode: 'environment' }), width: { ideal: 1920 }, height: { ideal: 1440 } } });
          if (closed) return stop();
          video.current!.srcObject = stream;
          await video.current!.play();
        };
        // A remembered camera can disappear, so fall back to whatever faces away.
        await start(lens).catch(() => start());
        if (closed) return;
        // Camera names are only given once access has been allowed.
        const found = await rearCameras();
        const current = () => stream?.getVideoTracks()[0]?.getSettings().deviceId ?? '';
        const best = lens ? undefined : mainCamera(found);
        if (best && best !== current()) await start(best);
        if (closed) return;
        inUse.current = current();
        setLenses(found);
        setReady(true);
        setNote('Fit the whole plate in the frame.');
      } catch {
        if (!closed) setNote('The camera is not available. Allow camera access for this app in your device settings, or use a photo you already have.');
      }
    })();
    return () => {
      closed = true;
      stop();
    };
  }, [lens]);

  const take = () => {
    const v = video.current!;
    if (!v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')!.drawImage(v, 0, 0);
    canvas.toBlob((b) => (b ? onPhoto(new File([b], 'meal.jpg', { type: 'image/jpeg' })) : setNote('That picture did not take. Try again.')), 'image/jpeg', 0.9);
  };
  const nextLens = () => {
    const at = lenses.findIndex((l) => l.deviceId === inUse.current);
    const id = lenses[(at + 1) % lenses.length].deviceId;
    saveCamera(id);
    setLens(id);
  };

  return (
    <Sheet title="Photograph your food" onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={take}>Take photo</Button></>}>
      <video ref={video} muted playsInline autoPlay className="h-[45dvh] w-full rounded-xl bg-black object-cover" />
      <p role="status" className="text-muted">{note}</p>
      {lenses.length > 1 && <Button onClick={nextLens}>Blurry or zoomed in? Try another camera</Button>}
      <button type="button" className="min-h-11 text-sm underline" onClick={onLibrary}>Use a photo you already have</button>
    </Sheet>
  );
}
