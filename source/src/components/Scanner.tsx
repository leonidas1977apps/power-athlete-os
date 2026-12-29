import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Info';
import { Button, Field } from './ui';
import { isBarcode } from '../engine/food';

/** Live camera barcode reading, with typing the number as the fallback. */
export default function Scanner({ busy, message, onCode, onClose }: { busy: boolean; message: string; onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [typed, setTyped] = useState('');
  const [camera, setCamera] = useState('Starting the camera…');

  useEffect(() => {
    let closed = false;
    let stop = () => {};
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (closed) return;
        let last = '';
        const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          video.current!,
          (result) => {
            const code = result?.getText();
            if (code && code !== last && isBarcode(code)) {
              last = code;
              onCodeRef.current(code);
            }
          },
        );
        stop = () => controls.stop();
        if (closed) stop();
        else setCamera('Hold the barcode flat and steady in the frame.');
      } catch {
        if (!closed) setCamera('The camera is not available. Type the number under the barcode instead.');
      }
    })();
    return () => {
      closed = true;
      stop();
    };
  }, []);

  return (
    <Sheet title="Scan a barcode" onClose={onClose}>
      <video ref={video} muted playsInline className="aspect-video w-full rounded-xl bg-black object-cover" />
      <p className="text-muted">{camera}</p>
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
