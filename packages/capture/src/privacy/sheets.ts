// A drawer or a pop-up often lies over a form. What its solid ground hides cannot be in a picture, and to
// cover it there would only hide the drawer. A sheet counts when the browser itself says that it lies above
// the field, and when nothing about it lets light through. In any doubt the field stays covered.
import type { Rect } from '@straight-audit/core';
import { boxOf, elementsAt, encloses, parentOf } from '../page/dom.ts';
import type { Look } from '../page/look.ts';

type Point = readonly [x: number, y: number];

const isLifted = ({ position, zIndex }: CSSStyleDeclaration) =>
  position === 'fixed' || (position !== 'static' && zIndex !== 'auto');

/** Colours in newer notations may be see-through, so they do not count. */
const hasSolidGround = ({ backgroundColor, backgroundClip }: CSSStyleDeclaration) =>
  /^rgb\(/.test(backgroundColor) && backgroundClip === 'border-box';

const isUpright = ({ transform, rotate }: CSSStyleDeclaration) =>
  rotate === 'none' && (transform === 'none' || /^matrix\([^,]+, 0, 0,/.test(transform));

const NOT_SET = /^(?:none)?$/;
const letsNothingThrough = (style: CSSStyleDeclaration) =>
  NOT_SET.test(style.getPropertyValue('-webkit-mask-box-image-source')) &&
  style.opacity === '1' &&
  style.filter === 'none' &&
  style.clipPath === 'none' &&
  style.maskImage === 'none' &&
  style.mixBlendMode === 'normal' &&
  isUpright(style);

const isSolid = (look: Look, element: Element): boolean => {
  const style = look.styleOf(element);
  // Written over several lines or columns, it has gaps that its outline does not tell of.
  if (!isLifted(style) || !hasSolidGround(style) || element.getClientRects().length !== 1) return false;
  for (let up: Element | null = element; up; up = parentOf(up)) if (!letsNothingThrough(look.styleOf(up))) return false;
  return true;
};

const overlap = (one: Rect, other: Rect): Rect | null => {
  const x = Math.max(one.x, other.x);
  const y = Math.max(one.y, other.y);
  const w = Math.min(one.x + one.w, other.x + other.w) - x;
  const h = Math.min(one.y + one.h, other.y + other.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
};

/** What is left of a rectangle when another one is cut out of it. */
const without = (rect: Rect, cut: Rect): Rect[] => {
  const hole = overlap(rect, cut);
  if (!hole) return [rect];
  const right = hole.x + hole.w;
  const bottom = hole.y + hole.h;
  return [
    { x: rect.x, y: rect.y, w: rect.w, h: hole.y - rect.y },
    { x: rect.x, y: bottom, w: rect.w, h: rect.y + rect.h - bottom },
    { x: rect.x, y: hole.y, w: hole.x - rect.x, h: hole.h },
    { x: right, y: hole.y, w: rect.x + rect.w - right, h: hole.h },
  ].filter(({ w, h }) => w > 0 && h > 0);
};

/** Whole pixels that lie inside the sheet, without its round corners. */
const groundOf = (look: Look, sheet: Element): Rect[] => {
  const { borderRadius } = look.styleOf(sheet);
  if (borderRadius.includes('%')) return [];
  const round = Math.ceil(Math.max(0, ...(borderRadius.match(/[\d.]+/g) ?? []).map(Number)));
  const { left, top, right, bottom } = boxOf(sheet);
  const [x, y] = [Math.ceil(left), Math.ceil(top)];
  const [w, h] = [Math.floor(right) - x, Math.floor(bottom) - y];
  return [
    { x, y: y + round, w, h: h - 2 * round },
    { x: x + round, y, w: w - 2 * round, h },
  ].filter((part) => part.w > 0 && part.h > 0);
};

const cornersOf = ({ x, y, w, h }: Rect): Point[] => {
  const [right, bottom] = [x + w - 1, y + h - 1];
  return [
    [x + 1, y + 1],
    [right, y + 1],
    [x + 1, bottom],
    [right, bottom],
  ];
};

/** The solid sheets that the browser paints above an element at one point. */
const sheetsOver = (look: Look, element: Element, [x, y]: Point): Element[] => {
  const pile = elementsAt(element.ownerDocument, x, y);
  return (
    pile
      .slice(0, Math.max(0, pile.indexOf(element)))
      // What is inside the field belongs to it, and may well be the words that were typed.
      .filter((other) => !encloses(other, element) && !encloses(element, other) && isSolid(look, other))
  );
};

/** A reflection repeats what is private at a place that nothing on the page tells of. */
export const isReflected = (look: Look, element: Element): boolean => {
  for (let up: Element | null = element; up; up = parentOf(up))
    if (!NOT_SET.test(look.styleOf(up).getPropertyValue('-webkit-box-reflect'))) return true;
  return false;
};

/** The parts of an area that a person could see. `box` is where the element itself is, `area` is a little larger. */
export const uncovered = (look: Look, element: Element, box: Rect, area: Rect): Rect[] => {
  const shown = overlap(box, { x: 0, y: 0, ...look.view });
  if (!shown) return [area];
  const middle: Point = [shown.x + shown.w / 2, shown.y + shown.h / 2];
  const sheets = new Set([middle, ...cornersOf(shown)].flatMap((point) => sheetsOver(look, element, point)));
  let parts = [area];
  for (const sheet of sheets)
    for (const ground of groundOf(look, sheet)) {
      const hidden = overlap(shown, ground);
      const isAbove = hidden && cornersOf(hidden).every((point) => sheetsOver(look, element, point).includes(sheet));
      if (isAbove) parts = parts.flatMap((part) => without(part, ground));
    }
  return parts;
};
