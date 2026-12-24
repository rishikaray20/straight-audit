// A control that leans towards the pointer. Only its face moves: the button keeps its place, so the
// thing to click is always where it looked like it was.
import type { Point } from '../thread/geometry.ts';
import { wantsLessMotion } from './motion.ts';

const REACH = 70;
const SHARE = 0.22;

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** How far the face moves for a pointer at this place. Nothing once it is out of reach. */
export const leanOver = ({ left, top, width, height }: Box, pointer: Point): Point => {
  const x = pointer.x - (left + width / 2);
  const y = pointer.y - (top + height / 2);
  const near = Math.abs(x) < width / 2 + REACH && Math.abs(y) < height / 2 + REACH;
  return near ? { x: x * SHARE, y: y * SHARE } : { x: 0, y: 0 };
};

/** Attaches the behaviour to a button whose first child is its face. Returns how to take it off. */
export const magnetise = (button: HTMLElement): (() => void) => {
  const face = button.firstElementChild;
  const listening = new AbortController();
  const move = ({ pointerType, clientX, clientY }: PointerEvent) => {
    if (pointerType !== 'mouse' || !(face instanceof HTMLElement) || wantsLessMotion()) return;
    const { x, y } = leanOver(button.getBoundingClientRect(), { x: clientX, y: clientY });
    const leaning = x !== 0 || y !== 0;
    button.toggleAttribute('data-leaning', leaning);
    face.style.translate = leaning ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : '';
  };
  document.addEventListener('pointermove', move, { passive: true, signal: listening.signal });
  return () => listening.abort();
};
