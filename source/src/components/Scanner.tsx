import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Info';
import { Button, Field } from './ui';
import { isBarcode } from '../engine/food';
import { mainCamera, rearCameras, saveCamera, savedCamera } from '../lib/camera';

/** Live camera barcode reading, with typing the number as the fallback. */
export default function Scanner({ busy, message, onCode, onClose }: { busy: boolean; message: string; onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [typed, setTyped] = useState('');
  const [camera, setCamera] = useState('Starting the camera…');
  const [lenses, setLenses] = useState<{ deviceId: string }[]>([]);
  const [lens, setLens] = useState(savedCamera);
  const inUse = useRef('');

  useEffect(() => {
    let closed = false;
    let stop = () => {};
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (closed) return;
        let last = '';
        const reader = new BrowserMultiFormatReader();
        const read = (result: { getText(): string } | undefined) => {
          const code = result?.getText();
          if (code && code !== last && isBarcode(code)) {
            last = code;
            onCodeRef.current(code);
          }
        };
        const start = async (id?: string) => {
          const controls = await reader.decodeFromConstraints({ video: id ? { deviceId: { exact: id } } : { facingMode: 'environment' } }, video.current!, read);
          stop = () => controls.stop();
          if (closed) stop();
        };
        // A remembered camera can disappear, so fall back to whatever faces away.
        await start(lens).catch(() => start());
        if (closed) return;
        // Camera names are only given once access has been allowed.
        const found = await rearCameras();
        const current = () => (video.current?.srcObject as MediaStream | null)?.getVideoTracks()[0]?.getSettings().deviceId ?? '';
        const best = lens ? undefined : mainCamera(found);
        if (best && best !== current()) {
          stop();
          await start(best);
        }
        if (closed) return;
        inUse.current = current();
        setLenses(found);
        setCamera('Hold the barcode flat and steady in the frame.');
      } catch {
        if (!closed) setCamera('The camera is not available. Type the number under the barcode instead.');
      }
    })();
    return () => {
      closed = true;
      stop();
    };
  }, [lens]);

  const nextLens = () => {
    const at = lenses.findIndex((l) => l.deviceId === inUse.current);
    const id = lenses[(at + 1) % lenses.length].deviceId;
    saveCamera(id);
    setLens(id);
  };

  return (
    <Sheet title="Scan a barcode" onClose={onClose}>
      <video ref={video} muted playsInline className="aspect-video w-full rounded-xl bg-black object-cover" />
      <p className="text-muted">{camera}</p>
      {lenses.length > 1 && <Button onClick={nextLens}>Blurry or zoomed in? Try another camera</Button>}
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (isBarcode(typed)) onCode(typed); }}>
        <div className="min-w-0 flex-1">
          <Field label="Barcode number"><input inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} /></Field>
        </div>
        <Button variant="primary" type="submit" disabled={busy || !isBarcode(typed)}>Look up</Button>
      </form>
      <p role="status" className="font-semibold text-warn">{busy ? 'Looking it up…' : message}</p>
      <p className="text-xs text-muted">Only the barcode number is sent, to Open Food Facts.</p>
    </Sheet>
  );
}
