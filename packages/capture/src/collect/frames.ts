// Frames, and whether they could be read. A checkout step inside one that could not is a loose end.
import { type FrameNote, LIST_LIMIT, shareOfWindow } from '@straight-audit/core';
import { attributeOf, tagOf } from '../page/dom.ts';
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

/** A closed part of the page is noted beside the frames: what is in it was not read either. */
export const readFrames = (reading: Reading): FrameNote[] =>
  [...reading.page.spots.frame, ...reading.page.closed]
    .filter((spot) => isSpotSeen(reading, spot))
    .slice(0, LIST_LIMIT)
    .map((spot) => {
      const rect = reading.look.rectOf(spot.element, spot.scene);
      return {
        origin: cut(siteOf(spot), 200),
        rect,
        covers: shareOfWindow(rect, reading.look.view),
        readable: isReadableFrame(spot),
      };
    });
