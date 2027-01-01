import { useSyncExternalStore } from 'react';
import { prefs } from './prefs';

/** The picture that stands for you, top right: your own photo, or a silhouette carrying your initial. */
export type Figure = 'female' | 'male';
export const isPhoto = (me: string) => me.startsWith('data:image/');

/** The first letter of your name; empty if you have not given one. */
export const initial = (name?: string) => Array.from(name?.trim() ?? '')[0]?.toLocaleUpperCase('en-GB') ?? '';

const CHANGED = 'athlete-os:me';
export function setMe(me: string) {
  prefs.setMe(me);
  dispatchEvent(new Event(CHANGED));
}
const watch = (f: () => void) => { addEventListener(CHANGED, f); return () => removeEventListener(CHANGED, f); };
export const useMe = () => useSyncExternalStore(watch, prefs.me);

/** A square from the middle of the picture, small enough to keep with the other choices. Re-encoding drops its location data. */
export async function squarePhoto(file: Blob, size = 256): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
