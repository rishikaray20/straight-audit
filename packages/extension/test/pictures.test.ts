import type { Rect } from '@straight-audit/core';
import { describe, expect, test, vi } from 'vitest';
import type { Measured } from '../src/messages/to-page.ts';
import { placeAll } from '../src/pictures/place.ts';
import { type Camera, takePicture } from '../src/pictures/take.ts';
import { toBlob } from '../src/worker/browser.ts';
import { measuredAs, PAY, VIEW } from './fake-host.ts';

const secret: Rect = { x: 10, y: 20, w: 100, h: 30 };

const cameraWith = (
  measures: readonly (Measured | null)[],
  captures: readonly (Blob | 'refused' | 'busy' | 'gone')[] = [],
) => {
  const measure = [...measures];
  const capture = [...captures];
  const paint = vi.fn(async (_: Blob, __: readonly Rect[], ___: number) => ({ webp: 'AAAA', ...VIEW }));
  const camera: Camera = {
    measure: async () => (measure.length > 1 ? (measure.shift() ?? null) : (measure[0] ?? null)),
    capture: async () => capture.shift() ?? new Blob(['x']),
    paint,
    pause: vi.fn(async () => undefined),
  };
  return { camera, paint };
};

describe('a picture', () => {
  test('is covered in the places that were measured before it', async () => {
    const { camera, paint } = cameraWith([measuredAs({ areas: [secret] })]);
    expect(await takePicture(camera)).toEqual({ webp: 'AAAA', ...VIEW, scale: 1, painted: [secret] });
    expect(paint).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), [secret], 1);
  });

  test('is taken again when something moved, and thrown away after three tries', async () => {
    const at = (x: number) => measuredAs({ areas: [{ ...secret, x }] });
    const settles = cameraWith([at(1), at(2), at(3)]);
    expect(await takePicture(settles.camera)).toMatchObject({ painted: [{ x: 3 }] });
    const moves = cameraWith([1, 2, 3, 4, 5, 6, 7].map(at));
    expect(await takePicture(moves.camera)).toBe('gone');
    expect(moves.paint).not.toHaveBeenCalled();
    expect(moves.camera.pause).toHaveBeenCalledTimes(3);
  });

  test.each([
    ['a page that does not answer', [null], []],
    ['a page that left in the meantime', [measuredAs(), null], []],
    ['a tab that is not in front', [measuredAs()], ['gone' as const]],
  ])('is not kept of %s', async (_, measures, captures) => {
    const { camera, paint } = cameraWith(measures, captures);
    expect(await takePicture(camera)).toBe('gone');
    expect(paint).not.toHaveBeenCalled();
  });

  test('waits for its turn when the browser is busy, and says when it is refused', async () => {
    expect(await takePicture(cameraWith([measuredAs()], ['busy']).camera)).toMatchObject({ webp: 'AAAA' });
    expect(await takePicture(cameraWith([measuredAs()], ['refused']).camera)).toBe('refused');
  });

  test('that has another size than the page is thrown away, because the covers would be in the wrong place', async () => {
    expect(await takePicture(cameraWith([measuredAs({ scale: 2 })]).camera)).toBe('gone');
  });
});

describe('private areas inside a frame', () => {
  const outer = { x: 300, y: 100, w: 404, h: 304 };
  const inner = { x: 302, y: 102, w: 400, h: 300 };
  const cover = { x: 296, y: 96, w: 412, h: 312 };
  const page = measuredAs({ areas: [secret, cover], frames: [{ origin: PAY, outer, inner }] });
  const inside = measuredAs({
    areas: [
      { x: 10, y: 10, w: 80, h: 20 },
      { x: 390, y: 290, w: 80, h: 80 },
      { x: 500, y: 0, w: 5, h: 5 },
    ],
    view: { w: 400, h: 300 },
  });

  test('take the place of the cover over the whole frame, and stay inside it', () => {
    expect(placeAll(page, [{ origin: PAY, measured: inside }]).areas).toEqual([
      secret,
      { x: 312, y: 112, w: 80, h: 20 },
      { x: 692, y: 392, w: 10, h: 10 },
    ]);
  });

  test.each([
    ['is scaled', page, { ...inside, view: { w: 800, h: 600 } }],
    ['has no room for a page', { ...page, frames: [{ origin: PAY, outer, inner: { ...inner, w: 0, h: 0 } }] }, inside],
    ['has a twin', { ...page, frames: [...page.frames, ...page.frames] }, inside],
    ['is not on the page', { ...page, frames: [] }, inside],
  ])('are not trusted when the frame %s: it stays covered whole', (_, around, measured) => {
    expect(placeAll(around, [{ origin: PAY, measured }]).areas).toContainEqual(cover);
  });

  test('of a frame in a frame are counted from the page', () => {
    const bank = 'https://bank.example.com';
    const place = { x: 50, y: 60, w: 100, h: 100 };
    const around = {
      ...inside,
      areas: [{ x: 46, y: 56, w: 108, h: 108 }],
      frames: [{ origin: bank, outer: place, inner: place }],
    };
    const deepest = measuredAs({ areas: [{ x: 1, y: 2, w: 3, h: 4 }], view: { w: 100, h: 100 } });
    const frames = [
      { origin: bank, measured: deepest },
      { origin: PAY, measured: around },
    ];
    expect(placeAll(page, frames).areas).toEqual([secret, { x: 353, y: 164, w: 3, h: 4 }]);
  });
});

test('a picture from the browser is read without a request', async () => {
  const blob = toBlob(`data:image/png;base64,${btoa('pixels')}`);
  expect([blob.type, await blob.text()]).toEqual(['image/png', 'pixels']);
});
