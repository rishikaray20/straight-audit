// Geometry and styles, read when first asked for and never twice. Nothing here writes to the page,
// so one layout serves the whole observation.
import type { Rect } from '@straight-audit/core';
import { boxOf, isShown, parentOf, tagOf } from './dom.ts';
import { whole } from './text.ts';
import { INLINE, type Scene } from './walk.ts';

export interface Look {
  /** In CSS pixels of the viewport of the outermost page. */
  readonly rectOf: (element: Element, scene: Scene) => Rect;
  readonly styleOf: (element: Element) => CSSStyleDeclaration;
  /** Whether a person could see it, now or by scrolling down. */
  readonly isSeen: (element: Element, scene: Scene) => boolean;
  readonly view: { readonly w: number; readonly h: number };
}

/** What is known of one element so far. Each record leads to the one above, so climbing asks the page once. */
interface Known {
  readonly element: Element;
  readonly scene: Scene;
  above?: Known | null;
  style?: CSSStyleDeclaration;
  rect?: Rect;
  position?: string;
  clips?: boolean;
  open?: boolean;
  placed?: boolean;
  seen?: boolean;
}

interface Book {
  readonly known: Map<Element, Known>;
  /** Styles asked for without saying in which document the element is, so there is no record to put them in. */
  readonly styles: Map<Element, CSSStyleDeclaration>;
  readonly view: { readonly w: number; readonly h: number };
  readonly scrolled: number;
}

/** A box this small is how pages keep words for screen readers only. */
const SPECK = 1;

const knownOf = ({ known, styles }: Book, element: Element, scene: Scene): Known => {
  const old = known.get(element);
  if (old) return old;
  const style = styles.get(element);
  const fresh: Known = style ? { element, scene, style } : { element, scene };
  known.set(element, fresh);
  return fresh;
};

const above = (book: Book, about: Known): Known | null => {
  if (about.above !== undefined) return about.above;
  const parent = parentOf(about.element);
  about.above = parent && knownOf(book, parent, about.scene);
  return about.above;
};

const styleOf = (about: Known): CSSStyleDeclaration => {
  about.style ??= getComputedStyle(about.element);
  return about.style;
};

const rectOf = (book: Book, about: Known): Rect => {
  if (about.rect) return about.rect;
  const { x, y, width, height } = boxOf(about.element);
  const { frame } = about.scene;
  const port = frame ? portOf(book, about.scene) : ORIGIN;
  about.rect = { x: whole(x + port.x), y: whole(y + port.y), w: whole(width), h: whole(height) };
  return about.rect;
};

const ORIGIN = { x: 0, y: 0 };

/** The window a document is seen through: the viewport, or the frame that shows it. */
const portOf = (book: Book, { frame }: Scene): Rect => {
  if (!frame) return { ...ORIGIN, ...book.view };
  const { x, y, w, h } = rectOf(book, knownOf(book, frame.element, frame.scene));
  return { x: x + frame.element.clientLeft, y: y + frame.element.clientTop, w, h };
};

const readPosition = (about: Known): string => {
  if (about.position !== undefined) return about.position;
  const { position, overflowY } = styleOf(about);
  about.position = position;
  about.clips = overflowY !== 'visible';
  return position;
};

const isClippedAway = ({ clip, clipPath }: CSSStyleDeclaration): boolean =>
  /^rect\((?:0(?:px)?|1px)(?:, ?(?:0(?:px)?|1px)){3}\)$/.test(clip) || /^inset\((?:50|100)%\)$/.test(clipPath);

/** True for a closed drawer, a folded panel or a clipped speck. These hide whatever is inside them. */
const isShut = (book: Book, about: Known): boolean => {
  const position = readPosition(about);
  if (!about.clips && position !== 'absolute' && position !== 'fixed') return false;
  const { y, w, h } = rectOf(book, about);
  if (about.clips && (w <= SPECK || h <= SPECK)) return true;
  if (position === 'absolute') return isClippedAway(styleOf(about));
  if (position !== 'fixed') return false;
  const port = portOf(book, about.scene);
  return y >= port.y + port.h || y + h <= port.y;
};

const isOpen = (book: Book, about: Known): boolean => {
  if (about.open !== undefined) return about.open;
  const parent = above(book, about);
  about.open = !isShut(book, about) && (parent === null || isOpen(book, parent));
  return about.open;
};

/** Words in a line have the place of the box around them, which is cheaper to measure and shared. */
const isPlaced = (book: Book, about: Known): boolean => {
  if (about.placed !== undefined) return about.placed;
  const parent = INLINE.has(tagOf(about.element)) && readPosition(about) === 'static' && above(book, about);
  about.placed = parent && !about.clips ? isPlaced(book, parent) : isOnPage(book, about) && isOpen(book, about);
  return about.placed;
};

const isOnPage = (book: Book, about: Known): boolean => {
  const { x, y, w, h } = rectOf(book, about);
  return w > SPECK && h > SPECK && x < book.view.w && x + w > 0 && y + h + book.scrolled > 0;
};

const SHOWN = { visibilityProperty: true, opacityProperty: true };

const isSeen = (book: Book, about: Known): boolean => {
  about.seen ??= judge(book, about);
  return about.seen;
};

const judge = (book: Book, about: Known): boolean => {
  const { frame } = about.scene;
  if (frame && !isSeen(book, knownOf(book, frame.element, frame.scene))) return false;
  if (isShown(about.element, SHOWN)) return isPlaced(book, about);
  // An element without a box of its own is reported as not shown, so the one around it is asked.
  const parent = above(book, about);
  return parent !== null && styleOf(about).display === 'contents' && isSeen(book, parent);
};

export const createLook = (doc: Document): Look => {
  const root: Element | null = doc.documentElement;
  const view = { w: whole(root?.clientWidth ?? 0), h: whole(root?.clientHeight ?? 0) };
  const scrolled = whole(doc.defaultView?.scrollY ?? 0);
  const book: Book = { known: new Map(), styles: new Map(), view, scrolled };
  return {
    rectOf: (element, scene) => rectOf(book, knownOf(book, element, scene)),
    styleOf(element) {
      const about = book.known.get(element);
      if (about) return styleOf(about);
      const style = book.styles.get(element) ?? getComputedStyle(element);
      book.styles.set(element, style);
      return style;
    },
    isSeen: (element, scene) => isSeen(book, knownOf(book, element, scene)),
    view,
  };
};
