// Says where an element stands, so that the debugging protocol can find the same one from outside the page.
import { portOf } from '@straight-audit/capture';
import type { FrameRoom, Place, Standing } from './api.ts';

const SHADOW = -1;

export const placeOf = (element: Element): Place => {
  const place: number[] = [];
  let at: Element | null = element;
  while (at) {
    let before = 0;
    for (let other = at.previousElementSibling; other; other = other.previousElementSibling) before += 1;
    place.unshift(before);
    const root: Node | null = at.parentNode;
    if (root instanceof ShadowRoot) place.unshift(SHADOW);
    at = root instanceof ShadowRoot ? root.host : at.parentElement;
  }
  return place;
};

const frameAround = ({ defaultView }: Document): Element | null => {
  try {
    return defaultView?.frameElement ?? null;
  } catch {
    return null;
  }
};

/** Up to the document this script runs in, or the outermost one that may be read from it. */
export const standingOf = (element: Element): Standing => {
  const way: Place[] = [placeOf(element)];
  const page = element.ownerDocument.URL;
  let at: Document = element.ownerDocument;
  for (let frame = frameAround(at); at !== document && frame; frame = frameAround(at)) {
    way.unshift(placeOf(frame));
    at = frame.ownerDocument;
  }
  return { way, page };
};

const SHARE = 0.9;

/** The outermost thing around a frame that is laid over the page, when it covers the page. */
const windowAround = (frame: Element): Element | null => {
  const { clientWidth, clientHeight } = frame.ownerDocument.documentElement;
  let found: Element | null = null;
  for (let up: Element | null = frame; up; up = up.parentElement) {
    if (getComputedStyle(up).position !== 'fixed') continue;
    const { width, height } = up.getBoundingClientRect();
    if (width * height >= SHARE * clientWidth * clientHeight) found = up;
  }
  return found;
};

const isOpen = (frame: Element): boolean => {
  try {
    return (frame as HTMLIFrameElement).contentDocument !== null;
  } catch {
    return false;
  }
};

export const roomOf = (frame: Element, parts: ReadonlyMap<string, Element>): FrameRoom => {
  const { left, top } = frame.getBoundingClientRect();
  const over = windowAround(frame);
  const port = portOf(frame);
  return {
    place: placeOf(frame),
    rect: {
      x: Math.round(left + frame.clientLeft),
      y: Math.round(top + frame.clientTop),
      w: Math.round(frame.clientWidth),
      h: Math.round(frame.clientHeight),
    },
    port: port && { x: Math.round(port.x), y: Math.round(port.y) },
    isShown: frame.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && frame.clientWidth > 1,
    isOpen: isOpen(frame),
    over: over && [...parts].filter(([, element]) => over.contains(element)).map(([id]) => id),
  };
};
