// Phones with several rear cameras do not always hand a web page the right one, so we pick.
const SAVED = 'athlete-os:camera';

export const savedCamera = () => localStorage.getItem(SAVED) ?? undefined;
export const saveCamera = (id: string) => localStorage.setItem(SAVED, id);

const REAR = /back|rear|environment|bak|arrière|rück|trase|poster/i;
const WRONG = /tele|ultra|front|depth|macro|infrared/i;

/** The ordinary (1x) rear camera: never the telephoto or ultra-wide one. */
export function mainCamera(cameras: { deviceId: string; label: string }[]): string | undefined {
  const rear = cameras.filter((c) => REAR.test(c.label));
  // iPhones name the plain main lens simply "Back Camera"; Android numbers the main one lowest.
  const plain = rear.find((c) => /^back camera$/i.test(c.label.trim()));
  const sensible = rear.filter((c) => !WRONG.test(c.label)).sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }));
  return (plain ?? sensible[0])?.deviceId;
}

export async function rearCameras() {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === 'videoinput' && d.deviceId && !/front|user/i.test(d.label)).map((d) => ({ deviceId: d.deviceId, label: d.label }));
}
