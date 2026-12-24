// Takes one picture of a page and covers what is private before anything keeps it. What is private is
// measured before and after. If anything moved in between, the picture may show it, so it is thrown away.
import type { Rect } from '@straight-audit/core';
import type { Measured } from '../messages/to-page.ts';

export interface Painted {
  readonly webp: string;
  readonly w: number;
  readonly h: number;
}
export interface Picture extends Painted {
  readonly scale: number;
  readonly painted: Rect[];
}

export interface Camera {
  /** Nothing when a page did not answer, has moved on, or was scrolled. */
  readonly measure: () => Promise<Measured | null>;
  readonly capture: () => Promise<Blob | 'refused' | 'busy' | 'gone'>;
  readonly paint: (image: Blob, areas: readonly Rect[], scale: number) => Promise<Painted>;
  /** Waits until the browser allows the next one. */
  readonly pause: () => Promise<void>;
}

const TRIES = 3;

/** An image pixel more or less comes from rounding. More means that places on the page do not fit the picture. */
const isWhole = ({ w, h }: Painted, { view, scale }: Measured): boolean =>
  Math.abs(w - view.w * scale) <= 2 && Math.abs(h - view.h * scale) <= 2;

const tryOnce = async ({ measure, capture, paint }: Camera): Promise<Picture | 'refused' | 'again' | 'gone'> => {
  const before = await measure();
  if (!before) return 'gone';
  const image = await capture();
  if (image === 'busy') return 'again';
  if (!(image instanceof Blob)) return image;
  const after = await measure();
  if (!after) return 'gone';
  if (JSON.stringify(after) !== JSON.stringify(before)) return 'again';
  const painted = await paint(image, before.areas, before.scale);
  // The panel has just opened and the page is being made narrower.
  return isWhole(painted, before) ? { ...painted, scale: before.scale, painted: before.areas } : 'again';
};

export const takePicture = async (camera: Camera): Promise<Picture | 'refused' | 'gone'> => {
  for (let tries = 0; tries < TRIES; tries += 1) {
    await camera.pause();
    const taken = await tryOnce(camera);
    if (taken !== 'again') return taken;
  }
  return 'gone';
};
