import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';

/** Registers the offline worker and offers a reload when a newer build has downloaded. */
export default function UpdateBanner() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const requested = useRef(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    let reloading = false;
    const offer = () => registration?.waiting && navigator.serviceWorker.controller && setWaiting(registration.waiting);
    const check = () => document.visibilityState === 'visible' && registration?.update().catch(() => {});
    // Reload only when the update was asked for; the very first install also changes controller.
    const swapped = () => {
      if (requested.current && !reloading) {
        reloading = true;
        location.reload();
      }
    };
    navigator.serviceWorker.register('./sw.js').then((r) => {
      registration = r;
      offer();
      r.addEventListener('updatefound', () => {
        const next = r.installing;
        next?.addEventListener('statechange', () => next.state === 'installed' && offer());
      });
    }, (e) => console.error('Offline cache unavailable:', e));
    navigator.serviceWorker.addEventListener('controllerchange', swapped);
    document.addEventListener('visibilitychange', check);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', swapped);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+9.5rem)] z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-volt bg-raised p-3 text-sm font-semibold">
      <span>A new version is ready.</span>
      <Button variant="primary" onClick={() => { requested.current = true; waiting.postMessage('SKIP_WAITING'); }}>Update now</Button>
    </div>
  );
}
