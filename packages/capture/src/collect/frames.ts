// Frames, and whether they could be read. A checkout step inside one that could not is a loose end.
import { type FrameNote, LIST_LIMIT, type Rect } from '@straight-audit/core';
import { attributeOf, tagOf } from '../page/dom.ts';
import type { Look } from '../page/look.ts';
import { cut } from '../page/text.ts';
import { readableDocument, type Spot } from '../page/walk.ts';
import { isSpotSeen, type Reading } from './reading.ts';

/** The site a frame shows. The rest of the address can carry tokens. */
const siteOf = ({ element, scene }: Spot): string => {
  const address = attributeOf(element, 'src') ?? attributeOf(element, 'data') ?? '';
  if (address === '' || address === 'about:blank') return new URL(scene.doc.URL).origin;
  if (!URL.canParse(address, scene.doc.baseURI)) return 'unknown';
  const { origin, protocol } = new URL(address, scene.doc.baseURI);
  return origin === 'null' ? protocol : origin;
};

export const isReadableFrame = ({ element }: Spot): boolean =>
  tagOf(element) === 'iframe' && Boolean(readableDocument(element as HTMLIFrameElement)?.documentElement);

const shareInView = ({ x, y, w, h }: Rect, { view }: Look): number => {
  const across = Math.max(0, Math.min(x + w, view.w) - Math.max(x, 0));
  const down = Math.max(0, Math.min(y + h, view.h) - Math.max(y, 0));
  return Math.round((100 * across * down) / Math.max(1, view.w * view.h));
};

export const readFrames = (reading: Reading): FrameNote[] =>
  reading.page.spots.frame
    .filter((spot) => isSpotSeen(reading, spot))
    .slice(0, LIST_LIMIT)
    .map((spot) => {
      const rect = reading.look.rectOf(spot.element, spot.scene);
      return {
        origin: cut(siteOf(spot), 200),
        rect,
        covers: shareInView(rect, reading.look),
        readable: isReadableFrame(spot),
      };
    });
