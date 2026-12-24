// A picture is only kept when what it shows is known: nothing private moved while it was taken, and everything
// private is painted over.

import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { openPainter, type Painter } from '../../src/audit/painter.ts';
import { type Paint, takePicture } from '../../src/replay/picture.ts';
import { openTools } from './tools.ts';

const { browser, kit } = openTools();
let painter: Painter;
let page: Page;
beforeAll(async () => {
  painter = await openPainter(browser(), kit().painter);
  page = await browser().newPage({ viewport: { width: 200, height: 100 } });
  await page.setContent('<style>body{margin:0;background:rgb(255,0,0)}</style>');
}, 60_000);
afterAll(async () => {
  await Promise.all([painter.close(), page.close()]);
});

const AREA = { x: 20, y: 10, w: 60, h: 40 };

/** The colour of one point of a WebP, read by the browser itself. */
const colourAt = (webp: string, x: number, y: number) =>
  page.evaluate(
    async ([data, left, top]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/webp;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
      canvas?.drawImage(image, 0, 0);
      return [...(canvas?.getImageData(left, top, 1, 1).data ?? [])];
    },
    [webp, x, y] as const,
  );
const isRed = ([red = 0, green = 0]: readonly number[]) => red > 200 && green < 60;

test('the private part is painted over and the rest is left', async () => {
  const picture = await takePicture(page, async () => [AREA], painter.paint);
  expect(picture).toMatchObject({ w: 200, h: 100, areas: [AREA], scale: 1 });
  expect(isRed(await colourAt(picture?.webp ?? '', 50, 30))).toBe(false);
  expect(isRed(await colourAt(picture?.webp ?? '', 150, 80))).toBe(true);
});

describe('something private that moves', () => {
  const never: Paint = () => Promise.reject(new Error('painted a picture that should have been thrown away'));

  test('is waited for, and the picture is of the time it stood still', async () => {
    const places = [0, 1, 2, 3, 3, 3].map((x) => [{ ...AREA, x }]);
    const picture = await takePicture(page, async () => places.shift() ?? [], painter.paint);
    expect(picture?.areas).toEqual([{ ...AREA, x: 3 }]);
  });
  test('all the time leaves no picture', async () => {
    let x = 0;
    const measure = async () => {
      x += 1;
      return [{ ...AREA, x }];
    };
    expect(await takePicture(page, measure, never)).toBeNull();
    expect(x).toBe(6);
  });
  test('and a page that cannot be measured leaves none either', async () => {
    const measure = () => Promise.reject(new Error('the page cannot be read'));
    await expect(takePicture(page, measure, never)).rejects.toThrow('cannot be read');
  });
});
