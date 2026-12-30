/** Looks for a newer build now and, if there is one, installs it and reloads without a second tap. */
export async function forceUpdate(stillWanted?: () => boolean): Promise<'current' | 'updating'> {
  const registration = await navigator.serviceWorker?.getRegistration();
  // No offline copy to get past: a plain reload already fetches the newest files.
  if (!registration) {
    // An automatic check has nothing to do here, and reloading would loop.
    if (stillWanted) return 'current';
    location.reload();
    return 'updating';
  }
  await registration.update();
  const next = registration.installing ?? registration.waiting;
  if (!next) return 'current';
  if (next.state === 'installing') await new Promise<void>((done) => next.addEventListener('statechange', () => next.state !== 'installing' && done()));
  if (next.state === 'redundant') throw new Error('The download did not finish.');
  if (stillWanted && !stillWanted()) return 'current';
  if (next.state !== 'installed') {
    location.reload();
    return 'updating';
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  next.postMessage('SKIP_WAITING');
  return 'updating';
}
