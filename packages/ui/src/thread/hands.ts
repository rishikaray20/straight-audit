// What a pointer can do to the thread: brush across it, come near the frayed end, or take that end
// and pull. The page can still scroll by touch, because only a grab near the end is kept.
import { type Axis, alongOf, clamp, offOf, type Point } from './geometry.ts';
import type { Thread } from './thread.ts';

export interface HandOptions {
  readonly axis: Axis;
  /** True when there is something to pull straight. Asked each time, because it changes. */
  readonly canPull: () => boolean;
  readonly onPull: () => void;
}

const GRAB_WITHIN = 44;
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

export const bindHands = (canvas: HTMLElement, target: HTMLElement, thread: Thread, options: HandOptions) => {
  const { axis, canPull, onPull } = options;
  let before: Point | null = null;
  let grabbed: Point | null = null;

  const pointFrom = ({ clientX, clientY }: PointerEvent): Point => {
    const box = canvas.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  };
  const release = () => {
    if (!grabbed) return;
    grabbed = null;
    thread.hold(null);
    onPull();
  };
  const move = (event: PointerEvent) => {
    const now = pointFrom(event);
    if (grabbed) {
      thread.hold(now);
      if (alongOf(axis, now) - alongOf(axis, grabbed) > PULLED_BY) release();
      return;
    }
    const speed = before && brushSpeed(axis, thread.at(alongOf(axis, now)), before, now);
    if (speed) thread.pluck(alongOf(axis, now), speed);
    if (event.pointerType === 'mouse') thread.lean(leanTowards(axis, thread.end(), now));
    target.toggleAttribute('data-near-end', canPull() && distance(thread.end(), now) < GRAB_WITHIN);
    before = now;
  };
  const press = (event: PointerEvent) => {
    thread.skipRunIn();
    const now = pointFrom(event);
    if (!canPull() || distance(thread.end(), now) > GRAB_WITHIN) return;
    event.preventDefault();
    grabbed = now;
    thread.hold(now);
  };
  const leave = () => {
    before = null;
    thread.lean(0);
  };

  const listening = new AbortController();
  const listen = { signal: listening.signal };
  target.addEventListener('pointermove', move, { ...listen, passive: true });
  target.addEventListener('pointerdown', press, listen);
  target.addEventListener('pointerleave', leave, listen);
  for (const name of ['pointerup', 'pointercancel'] as const) addEventListener(name, release, listen);
  return () => listening.abort();
};
