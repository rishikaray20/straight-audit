// Where the page inside a frame is drawn on the page around it. Something inside is found by moving its place
// by as much, which is only true for a frame that is neither scaled, turned nor mirrored.
import type { Rect } from '@straight-audit/core';
import { boxOf, parentOf } from './dom.ts';

const isOnlyMoved = ({ transform, rotate, scale, offsetPath }: CSSStyleDeclaration): boolean =>
  (transform === 'none' || transform.startsWith('matrix(1, 0, 0, 1, ')) &&
  (rotate === 'none' || rotate === '0deg') &&
  (scale === 'none' || scale === '1') &&
  offsetPath === 'none';

/** What is around a frame can scale or turn it as well. */
const isDrawnAsItIs = (frame: Element): boolean => {
  for (let up: Element | null = frame; up; up = parentOf(up)) if (!isOnlyMoved(getComputedStyle(up))) return false;
  return true;
};

/** Whole pixels and parts of one differ by less than this. */
const ROUNDING = 1;
const isFullSize = ({ width, height }: DOMRect, { offsetWidth, offsetHeight }: HTMLElement): boolean =>
  Math.abs(width - offsetWidth) < ROUNDING && Math.abs(height - offsetHeight) < ROUNDING;

/** The place of the inner page, within the border and the padding. Null when it cannot be told by moving. */
export const portOf = (frame: Element): Rect | null => {
  const box = boxOf(frame);
  if (!isFullSize(box, frame as HTMLElement) || !isDrawnAsItIs(frame)) return null;
  const style = getComputedStyle(frame);
  const [left, top, right, bottom] = [style.paddingLeft, style.paddingTop, style.paddingRight, style.paddingBottom].map(
    (side) => Number.parseFloat(side) || 0,
  ) as [number, number, number, number];
  return {
    x: box.left + frame.clientLeft + left,
    y: box.top + frame.clientTop + top,
    w: frame.clientWidth - left - right,
    h: frame.clientHeight - top - bottom,
  };
};
