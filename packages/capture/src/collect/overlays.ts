// Finds what lies on top of the page. Some of it is a request the shopper has to answer. Some of it is
// the bag or a step of the checkout in a drawer, which is part of the shop and not a request.
import type { Rect } from '@straight-audit/core';
import { attributeOf, closest, elementAt, encloses, isElement, matches, parentOf } from '../page/dom.ts';
import type { Scene } from '../page/walk.ts';
import { isSpotSeen, type Reading } from './reading.ts';

export interface Overlay {
  readonly element: Element;
  readonly scene: Scene;
  readonly rect: Rect;
  /** The page behind it cannot be used until it is answered. */
  readonly blocking: boolean;
  /** The first words in it, which are nearly always its title. */
  readonly head: string;
  readonly isStep: boolean;
}

/** The middle, the edges and the corners: where pop-ups, banners and drawers are put. */
const POINTS: readonly (readonly [number, number])[] = [
  [0.5, 0.5],
  [0.5, 0.25],
  [0.5, 0.75],
  [0.5, 0.03],
  [0.5, 0.97],
  [0.03, 0.5],
  [0.97, 0.5],
  [0.03, 0.97],
  [0.97, 0.97],
  [0.03, 0.03],
  [0.97, 0.03],
];
const STEP =
  /^[^\p{L}\p{N}]*(?:(?:your|my|shopping|aapka|\u0906\u092a\u0915\u093e)\s+)*(?:bag|cart|basket|checkout|order summary|payment|pay\b|select payment|choose (?:how|a way|payment)|(?:delivery |shipping |add (?:new )?)?address|jhola|\u092c\u0948\u0917)/iu;
/** "Checkout is in our app" starts like a step and is a demand. */
const ASKS_FOR_SOMETHING =
  /\bapps?\b|\b(?:install|download|sign ?up|log ?in|subscribe|join|offers?)\b|\u0910\u092a|\?\s*$/iu;
const NOT_A_REQUEST = 'header, nav, footer, [role="banner"], [role="navigation"], [role="menu"], [role="listbox"]';

const shareOf = ({ w, h }: Rect, view: { w: number; h: number }) => (w * h) / Math.max(1, view.w * view.h);

const isLifted = ({ look }: Reading, element: Element): boolean => {
  const { position, zIndex } = look.styleOf(element);
  return position === 'fixed' || (position === 'absolute' && Number.parseInt(zIndex, 10) >= 10);
};

/** The outermost lifted element around a point, or nothing when the point is on the page itself. */
const liftedAround = (reading: Reading, hit: Element): Element | null => {
  let found: Element | null = null;
  for (let up: Element | null = hit; up; up = parentOf(up)) if (isLifted(reading, up)) found = up;
  return found;
};

/** What a person would touch at some points of the screen. It finds overlays with nothing in their markup. */
const touch = (reading: Reading): (Element | null)[] => {
  const { page, look } = reading;
  return POINTS.map(([across, down]) => {
    const hit = elementAt(page.scene.doc, look.view.w * across, look.view.h * down);
    return isElement(hit) ? liftedAround(reading, hit) : null;
  });
};

/** A dimmed backdrop often fills the screen, with the real box inside it. */
const boxInside = ({ look }: Reading, element: Element, scene: Scene): Element => {
  let box = element;
  for (let down = 0; down < 4 && shareOf(look.rectOf(box, scene), look.view) > 0.95; down += 1) {
    const [only, ...others] = [...box.children].filter((child) => look.isSeen(child, scene));
    if (!only || others.length > 0) break;
    box = only;
  }
  return box;
};

/** The button that closes it often comes first and says nothing about what it is. */
const headOf = ({ lines }: Reading, element: Element): string =>
  lines.find(
    ({ runs: [first], text }) =>
      first &&
      /\p{L}/u.test(text) &&
      encloses(element, first.node) &&
      !closest(first.parent, 'button, [role="button"]'),
  )?.text ?? '';

/** Named as the bag or the checkout, by its title or by the name it gives to a screen reader. */
const isStep = (head: string, ...elements: readonly Element[]): boolean =>
  [head, ...elements.map((element) => attributeOf(element, 'aria-label') ?? '')].some(
    (name) => STEP.test(name) && !ASKS_FOR_SOMETHING.test(name),
  );

const isModal = (element: Element): boolean =>
  matches(element, ':modal, [aria-modal="true"]') || element.querySelector('[aria-modal="true"]') !== null;

export const readOverlays = (reading: Reading): Overlay[] => {
  const { page, look } = reading;
  const said = page.spots.dialog.filter((spot) => isSpotSeen(reading, spot));
  const touched = touch(reading);
  const lifted = [...new Set(touched)].filter(
    (element): element is Element =>
      element !== null && !matches(element, NOT_A_REQUEST) && !said.some((spot) => encloses(element, spot.element)),
  );
  const isBlocking = (element: Element, scene: Scene) =>
    isModal(element) || shareOf(look.rectOf(element, scene), look.view) > 0.9 || !touched.includes(null);
  const toOverlay = (element: Element, scene: Scene): Overlay => {
    const box = boxInside(reading, element, scene);
    const head = headOf(reading, box);
    const rect = look.rectOf(box, scene);
    return {
      element: box,
      scene,
      rect,
      blocking: isBlocking(element, scene),
      head,
      isStep: isStep(head, element, box),
    };
  };
  return [
    ...said.map(({ element, scene }) => toOverlay(element, scene)),
    ...lifted.map((element) => toOverlay(element, page.scene)),
  ];
};

export const overlayOf = (overlays: readonly Overlay[], node: Node): Overlay | undefined =>
  overlays.findLast(({ element }) => encloses(element, node));
