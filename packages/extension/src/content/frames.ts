// Where the frames are that this page cannot read, so that one that reports for itself can be put in place.
import type { FrameNote, Rect } from '@straight-audit/core';
import type { Measured } from '../messages/to-page.ts';

type Win = Window & typeof globalThis;
/** Where the page inside a frame is drawn, or nothing when the frame is scaled or turned. */
type PortOf = (frame: Element) => Rect | null;

/** True for a page nobody around it can read. A frame of the same site is read by the page it is in. */
export const reportsForItself = (win: Pick<Win, 'parent'>): boolean => {
  if (win.parent === win) return true;
  try {
    return !win.parent.document;
  } catch {
    return true;
  }
};

const isClosed = (frame: HTMLIFrameElement): boolean => {
  try {
    return frame.contentDocument === null;
  } catch {
    return true;
  }
};

const siteAt = (address: string | null, base: string): string => {
  if (!address || !URL.canParse(address, base)) return '';
  const { origin } = new URL(address, base);
  return origin === 'null' ? '' : origin;
};

/** A checkout often opens in an empty frame that a form or a link is sent to. Then only the sender knows where it leads. */
const siteSentTo = (doc: Document, { name, baseURI }: HTMLIFrameElement): string => {
  if (name === '') return '';
  const senders = [...doc.querySelectorAll('form[target], a[target]')].filter(
    (sender) => sender.getAttribute('target') === name,
  );
  const last = senders.at(-1);
  return siteAt(last?.getAttribute('action') ?? last?.getAttribute('href') ?? null, baseURI);
};

const siteOf = (doc: Document, frame: HTMLIFrameElement): string =>
  siteAt(frame.getAttribute('src'), frame.baseURI) || siteSentTo(doc, frame);

const whole = (x: number, y: number, w: number, h: number): Rect => ({
  ...{ x: Math.round(x), y: Math.round(y) },
  ...{ w: Math.round(w), h: Math.round(h) },
});

const placeIn = (doc: Document, frame: HTMLIFrameElement, portOf: PortOf): Measured['frames'][number] => {
  const { left, top, width, height } = frame.getBoundingClientRect();
  // Without a size of its own no page fits in it, and so it stays covered whole.
  const { x, y, w, h } = portOf(frame) ?? { x: left, y: top, w: 0, h: 0 };
  return {
    origin: siteOf(doc, frame).slice(0, 200),
    outer: whole(left, top, width, height),
    inner: whole(x, y, w, h),
  };
};

const MOST = 40;
export const closedFrames = (doc: Document, portOf: PortOf): Measured['frames'] =>
  [...doc.querySelectorAll('iframe')]
    .filter(isClosed)
    .slice(0, MOST)
    .map((frame) => placeIn(doc, frame, portOf));

const isAt = (one: Rect, other: Rect): boolean =>
  Math.max(...[one.x - other.x, one.y - other.y, one.w - other.w, one.h - other.h].map(Math.abs)) <= 1;

/** A frame nobody can read is never of the page's own site. One that is said to be gets the site it was sent to. */
export const nameFrames = (
  notes: readonly FrameNote[],
  closed: Measured['frames'],
  own: string,
): readonly FrameNote[] =>
  notes.map((note) => {
    if (note.readable || note.origin !== own) return note;
    return { ...note, origin: closed.find(({ outer }) => isAt(outer, note.rect))?.origin || 'unknown' };
  });
