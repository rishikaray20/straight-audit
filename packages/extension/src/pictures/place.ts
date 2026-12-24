// Puts the private areas of a page and of the frames that report for themselves on one picture.
import type { Rect } from '@straight-audit/core';
import type { Measured } from '../messages/to-page.ts';

export interface FrameMeasure {
  readonly origin: string;
  readonly measured: Measured;
}

/** Capture covers a frame it cannot read with this much around it. */
const MARGIN = 4;

/** Whether an area is there only because of this frame. One that is larger covers something else as well. */
const isCoverOf =
  ({ x, y, w, h }: Rect, view: Measured['view']) =>
  (area: Rect): boolean => {
    const left = Math.max(0, x - MARGIN);
    const top = Math.max(0, y - MARGIN);
    const right = Math.min(view.w, x + w + MARGIN);
    const bottom = Math.min(view.h, y + h + MARGIN);
    const near = (one: number, other: number) => Math.abs(one - other) <= 1;
    return near(area.x, left) && near(area.y, top) && near(area.x + area.w, right) && near(area.y + area.h, bottom);
  };

const cutTo = ({ x, y, w, h }: Rect, area: Rect): Rect[] => {
  const left = Math.max(x, area.x);
  const top = Math.max(y, area.y);
  const right = Math.min(x + w, area.x + area.w);
  const bottom = Math.min(y + h, area.y + area.h);
  return right > left && bottom > top ? [{ x: left, y: top, w: right - left, h: bottom - top }] : [];
};

/**
 * A frame that measured itself is opened, and its own private areas are covered instead of all of it. It stays
 * covered whole when it cannot be told where in the page it is: two frames of one site, or one that is scaled.
 */
const openFrame = (page: Measured, { origin, measured }: FrameMeasure): Measured => {
  const [place, ...others] = page.frames.filter((frame) => frame.origin === origin);
  const isAlike =
    place !== undefined &&
    others.length === 0 &&
    Math.abs(place.inner.w - measured.view.w) <= 1 &&
    Math.abs(place.inner.h - measured.view.h) <= 1;
  if (!isAlike) return page;
  const { outer, inner } = place;
  const toPage = (rect: Rect): Rect => ({ ...rect, x: rect.x + inner.x, y: rect.y + inner.y });
  const isCover = isCoverOf(outer, page.view);
  return {
    ...page,
    areas: [
      ...page.areas.filter((area) => !isCover(area)),
      ...measured.areas.flatMap((area) => cutTo(inner, toPage(area))),
    ],
    frames: [
      ...page.frames.filter((frame) => frame !== place),
      ...measured.frames.map((frame) => ({ ...frame, outer: toPage(frame.outer), inner: toPage(frame.inner) })),
    ],
  };
};

export const placeAll = (page: Measured, frames: readonly FrameMeasure[]): Measured => {
  let whole = page;
  let waiting = [...frames];
  // A frame inside a frame has its place once the one around it is open.
  for (let before = Number.POSITIVE_INFINITY; waiting.length < before; ) {
    before = waiting.length;
    waiting = waiting.filter((frame) => {
      const next = openFrame(whole, frame);
      const isOpen = next !== whole;
      whole = next;
      return !isOpen;
    });
  }
  return whole;
};
