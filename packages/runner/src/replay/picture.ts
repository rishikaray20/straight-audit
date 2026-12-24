// A picture is kept only when nothing private moved while it was taken, and only after it was painted over.
import type { Rect } from '@straight-audit/core';
import type { Page } from 'playwright';

export interface Painted {
  readonly webp: string;
  readonly w: number;
  readonly h: number;
}
export interface Picture extends Painted {
  readonly areas: readonly Rect[];
  readonly scale: number;
}
export type Paint = (png: Buffer, areas: readonly Rect[], scale: number) => Promise<Painted>;

const TRIES = 3;

const isSame = (left: readonly Rect[], right: readonly Rect[]) => JSON.stringify(left) === JSON.stringify(right);

/** `measure` throws when the page cannot be read. Nobody then knows what the picture shows, so none is kept. */
export const takePicture = async (
  page: Page,
  measure: () => Promise<readonly Rect[]>,
  paint: Paint,
): Promise<Picture | null> => {
  for (let tried = 0; tried < TRIES; tried += 1) {
    const before = await measure();
    const png = await page.screenshot({ type: 'png', scale: 'css' });
    const after = await measure();
    if (isSame(before, after)) return { ...(await paint(png, before, 1)), areas: before, scale: 1 };
  }
  return null;
};
