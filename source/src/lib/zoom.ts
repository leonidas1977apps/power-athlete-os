// The viewport tag and `touch-action` cover most phones. Safari ignores both for pinching, so its gestures are refused here.
export function lockZoom() {
  const stop = (e: Event) => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
}
