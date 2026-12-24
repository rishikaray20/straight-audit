// Reads the words in a picture with a program that knows nothing of this project. Its data is on this machine.
import type { Page } from '@playwright/test';
import { createWorker } from 'tesseract.js';

export const openReader = async () => {
  const worker = await createWorker('eng', 1, {
    langPath: 'node_modules/@tesseract.js-data/eng/4.0.0',
    cacheMethod: 'none',
  });
  return {
    wordsIn: async (picture: Buffer): Promise<string> => (await worker.recognize(picture)).data.text,
    close: async () => {
      await worker.terminate();
    },
  };
};
export type PictureReader = Awaited<ReturnType<typeof openReader>>;

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface Opened {
  readonly png: Buffer;
  /** How far any pixel inside the areas is from the flat colour, on a scale of 255. */
  readonly spread: number;
}

/** Turns a stored picture into one the reader knows, and looks at the pixels that should be covered. */
export const openPicture = async (page: Page, webp: string, areas: readonly Area[]): Promise<Opened> => {
  const { png, spread } = await page.evaluate(
    async ([data, rects]) => {
      const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const cover = [0x6b, 0x72, 0x80, 0xff];
      let spread = 0;
      for (const { x, y, w, h } of rects) {
        // The outermost pixels are blended with their neighbours by the picture format.
        const { data: pixels } = context.getImageData(x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4));
        pixels.forEach((value, at) => {
          spread = Math.max(spread, Math.abs(value - (cover[at % 4] ?? 0)));
        });
      }
      const file = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
      return { png: btoa(Array.from(file, (byte) => String.fromCharCode(byte)).join('')), spread };
    },
    [webp, areas] as const,
  );
  return { png: Buffer.from(png, 'base64'), spread };
};
