// The parts of the screen a picture must not show: fields, places that repeat what was typed, and frames
// that cannot be read. When in doubt a part is covered. An error here must reach the caller, who then
// throws the picture away.
import { LIST_LIMIT, type Rect } from '@straight-audit/core';
import { isReadableFrame } from '../collect/frames.ts';
import { attributeNamesOf, attributeOf, boxOf, hasAttributes, isElement, tagOf, textContentOf } from '../page/dom.ts';
import { createLook, type Look } from '../page/look.ts';
import { isInput } from '../page/names.ts';
import { LONGEST_RUN, type Page, type Run, type Scene, walkPage } from '../page/walk.ts';
import type { Echo } from './echoes.ts';
import { createPrivacy, echoesOf, type Privacy } from './mask.ts';
import type { TypedValues } from './needles.ts';
import { isReflected, uncovered } from './sheets.ts';

/** Covers the edge of a letter that leans out of its box, and the glow of a focused field. */
const MARGIN = 4;

/** These show no typed words. A box that is ticked is part of the evidence. */
const SHOWS_NOTHING = /^(?:checkbox|radio|submit|button|image|reset|hidden|range|color)$/;

interface Placed {
  readonly box: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;
  readonly scene: Scene;
  /** Left out when no sheet may be trusted to hide it. */
  readonly element?: Element;
}
type Spotted = { readonly element: Element; readonly scene: Scene };

const boxed = ({ element, scene }: Spotted): Placed => ({ box: boxOf(element), scene, element });

const placesOf = ({ piece: { node, scene, parent }, start, end }: Echo<Run>): Placed[] => {
  const range = scene.doc.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const boxes = [...range.getClientRects()];
  return (boxes.length > 0 ? boxes : [boxOf(parent)]).map((box) => ({ box, scene, element: parent }));
};

const SHOWS_ATTRIBUTES = new Set(['input', 'img', 'option', 'optgroup', 'track', 'meter', 'progress']);

/** A style sheet can print an attribute: `content: attr(data-name)`. */
const isPrinted = (element: Element): boolean =>
  SHOWS_ATTRIBUTES.has(tagOf(element)) ||
  ['::before', '::after'].some((part) => !/^(?:none|normal|""|)$/.test(getComputedStyle(element, part).content));

/** Drawings are not read as text, so their words are looked at here. */
const isRepeating = (element: Element, { scrub }: Privacy): boolean => {
  // A picture in the address of an image can be a million letters long, and is never shown as words.
  const differs = (text: string | null) =>
    text !== null && !text.startsWith('data:') && (text.length > LONGEST_RUN || scrub(text) !== text);
  if (tagOf(element) === 'svg') return differs(textContentOf(element));
  if (!hasAttributes(element)) return false;
  return attributeNamesOf(element).some((name) => differs(attributeOf(element, name))) && isPrinted(element);
};

const repeating = ({ roots }: Page, privacy: Privacy): Spotted[] =>
  roots.flatMap(({ node, scene }) =>
    [...(isElement(node) ? [node] : []), ...node.querySelectorAll('*')]
      .filter((element) => isRepeating(element, privacy))
      .map((element) => ({ element, scene })),
  );

/** A page with thousands of fields must not keep the shopper waiting. The rest is covered without a look. */
const MOST_LOOKS = 100;

/** An input draws its words in its own box. A style sheet can print them anywhere, so there no sheet is trusted. */
const placedWords = (spot: Spotted): Placed =>
  SHOWS_ATTRIBUTES.has(tagOf(spot.element)) ? boxed(spot) : { box: boxOf(spot.element), scene: spot.scene };

const toRects = (look: Look, { box, scene: { frame }, element }: Placed, mayLook: boolean): Rect[] => {
  const port = frame && look.rectOf(frame.element, frame.scene);
  const across = port ? port.x + frame.element.clientLeft : 0;
  const down = port ? port.y + frame.element.clientTop : 0;
  const left = Math.max(0, Math.floor(box.left + across - MARGIN));
  const top = Math.max(0, Math.floor(box.top + down - MARGIN));
  const right = Math.min(look.view.w, Math.ceil(box.right + across + MARGIN));
  const bottom = Math.min(look.view.h, Math.ceil(box.bottom + down + MARGIN));
  const isEmpty = box.right <= box.left || box.bottom <= box.top;
  if (isEmpty || right <= left || bottom <= top) return [];
  const area = { x: left, y: top, w: right - left, h: bottom - top };
  if (element && mayLook && isReflected(look, element)) return [{ x: 0, y: 0, ...look.view }];
  if (!mayLook || frame || !element) return [area];
  return uncovered(look, element, { x: box.left, y: box.top, w: box.right - box.left, h: box.bottom - box.top }, area);
};

const covers = (outer: Rect, inner: Rect): boolean =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.w >= inner.x + inner.w &&
  outer.y + outer.h >= inner.y + inner.h;

/** Leaves out what another area covers already. With too many to list, everything is covered. */
const tidy = (rects: readonly Rect[], { w, h }: Look['view']): Rect[] => {
  const kept: Rect[] = [];
  for (const rect of rects.toSorted((left, right) => right.w * right.h - left.w * left.h)) {
    if (kept.length === LIST_LIMIT) return [{ x: 0, y: 0, w, h }];
    if (!kept.some((other) => covers(other, rect))) kept.push(rect);
  }
  return kept;
};

/** In CSS pixels of the viewport, a little larger than what they cover. */
export const privateAreas = (doc: Document, typed: TypedValues): Rect[] => {
  const page = walkPage(doc);
  const privacy = createPrivacy(page, typed);
  const look = createLook(doc);
  const { input, field, frame, canvas } = page.spots;
  const places = [
    ...input.filter((spot) => !isInput(spot, SHOWS_NOTHING)).map(boxed),
    ...[...field, ...canvas, ...page.closed].map(boxed),
    ...frame.filter((spot) => !isReadableFrame(spot)).map(boxed),
    ...echoesOf(page, privacy).flatMap(placesOf),
    ...page.runs
      .filter(({ node }) => node.length > LONGEST_RUN)
      .map(({ parent, scene }) => boxed({ element: parent, scene })),
    ...repeating(page, privacy).map(placedWords),
  ];
  return tidy(
    places.flatMap((place, index) => toRects(look, place, index < MOST_LOOKS)),
    look.view,
  );
};
