// What a pointer can do to the thread: brush across it, come near the frayed end, or take that end
// and pull. The end has a handle of its own, so a finger can pull it while the page still scrolls
// everywhere else.
import { type Axis, alongOf, clamp, offOf, type Point } from './geometry.ts';
import type { Thread } from './thread.ts';

export interface HandOptions {
  readonly axis: Axis;
  /** The box the thread is drawn in. */
  readonly canvas: HTMLElement;
  /** Everything a pointer may brush the cord from. */
  readonly ground: HTMLElement;
  /** Sits on the frayed end. Hidden when there is nothing to pull. */
  readonly handle: HTMLElement;
  readonly onPull: () => void;
}

const LEAN_WITHIN = 120;
const PULLED_BY = 60;

const distance = (from: Point, to: Point) => Math.hypot(from.x - to.x, from.y - to.y);

/** Speed of a pointer that crossed the cord between two moves, or null when it did not cross. */
export const brushSpeed = (axis: Axis, cord: Point, before: Point, now: Point): number | null => {
  const from = offOf(axis, before) - offOf(axis, cord);
  const to = offOf(axis, now) - offOf(axis, cord);
  return from * to < 0 ? to - from : null;
};

/** How far the frayed end bends towards a pointer: most when close, nothing beyond the reach. */
export const leanTowards = (axis: Axis, end: Point, pointer: Point): number => {
  const away = distance(end, pointer);
  if (away >= LEAN_WITHIN) return 0;
  return clamp((offOf(axis, pointer) - offOf(axis, end)) * 0.48 * (1 - away / LEAN_WITHIN), -24, 24);
};

const pointIn = (canvas: HTMLElement, { clientX, clientY }: PointerEvent): Point => {
  const box = canvas.getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top };
};

type PointerName = 'pointermove' | 'pointerdown' | 'pointerleave' | 'pointerup' | 'pointercancel';

export const bindHands = (thread: Thread, { axis, canvas, ground, handle, onPull }: HandOptions): (() => void) => {
  const { signal, abort } = stopper();
  const on = (target: HTMLElement, name: PointerName, listener: (event: PointerEvent) => void) =>
    target.addEventListener(name, listener, { signal, passive: name !== 'pointerdown' });
  let before: Point | null = null;
  let grabbed: Point | null = null;

  const letGo = () => {
    if (!grabbed) return;
    grabbed = null;
    thread.hold(null);
    onPull();
  };
  const brush = (now: Point, pointerType: string) => {
    const along = alongOf(axis, now);
    const speed = before && brushSpeed(axis, thread.at(along), before, now);
    if (speed) thread.pluck(along, speed);
    if (pointerType === 'mouse') thread.lean(leanTowards(axis, thread.end(), now));
    before = now;
  };
  on(ground, 'pointermove', (event) => {
    const now = pointIn(canvas, event);
    if (!grabbed) return brush(now, event.pointerType);
    thread.hold(now);
    if (alongOf(axis, now) - alongOf(axis, grabbed) > PULLED_BY) letGo();
  });
  on(handle, 'pointerdown', (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    grabbed = pointIn(canvas, event);
    thread.hold(grabbed);
  });
  on(handle, 'pointerup', letGo);
  on(handle, 'pointercancel', letGo);
  on(ground, 'pointerdown', thread.skipRunIn);
  on(ground, 'pointerleave', () => {
    before = null;
    thread.lean(0);
  });
  return abort;
};

const stopper = () => {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
};
