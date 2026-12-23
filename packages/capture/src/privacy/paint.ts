// Paints private areas over and makes the picture small enough to keep. It runs in a page or in a service
// worker, so it uses nothing of the page.
import { type Rect, SHOT_LIMIT } from '@straight-audit/core';

export interface Painted {
  /** WebP as base64, without the `data:` part. */
  readonly webp: string;
  readonly w: number;
  readonly h: number;
}

const COVER = '#6b7280';
const QUALITIES = [0.82, 0.6, 0.4, 0.2];
const CHUNK = 0x8000;

const toBase64 = (bytes: Uint8Array): string => {
  let text = '';
  for (let at = 0; at < bytes.length; at += CHUNK) text += String.fromCharCode(...bytes.subarray(at, at + CHUNK));
  return btoa(text);
};

const encode = async (canvas: OffscreenCanvas): Promise<string> => {
  for (const quality of QUALITIES) {
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
    const webp = toBase64(new Uint8Array(await blob.arrayBuffer()));
    if (webp.length <= SHOT_LIMIT) return webp;
  }
  throw new Error('This picture is too large to keep.');
};

/** `scale` is the number of image pixels for one CSS pixel. The original is not kept anywhere. */
export const paintOut = async (image: Blob, areas: readonly Rect[], scale: number): Promise<Painted> => {
  const bitmap = await createImageBitmap(image);
  const { width: w, height: h } = bitmap;
  const canvas = new OffscreenCanvas(w, h);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot paint pictures here.');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  context.fillStyle = COVER;
  for (const area of areas) {
    const left = Math.floor(area.x * scale);
    const top = Math.floor(area.y * scale);
    context.fillRect(
      left,
      top,
      Math.ceil((area.x + area.w) * scale) - left,
      Math.ceil((area.y + area.h) * scale) - top,
    );
  }
  return { webp: await encode(canvas), w, h };
};
