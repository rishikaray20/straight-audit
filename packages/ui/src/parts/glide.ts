// Moves one marker between the options of a group. It stretches towards the new option, then settles.
import { mix } from '../thread/geometry.ts';
import { wantsLessMotion } from './motion.ts';

export interface Span {
  readonly start: number;
  readonly size: number;
  /** Options may wrap onto a second row. */
  readonly top: number;
}

/** Where the marker is at the start, in the middle and at the end of a glide. */
export const glideFrames = (from: Span, to: Span): readonly [Span, Span, Span] => {
  const top = mix(from.top, to.top, 0.5);
  // On another row there is nothing to stretch over, so it goes the straight way.
  if (Math.abs(from.top - to.top) > 1)
    return [from, { start: mix(from.start, to.start, 0.5), size: mix(from.size, to.size, 0.5), top }, to];
  const start = Math.min(from.start, to.start);
  const end = Math.max(from.start + from.size, to.start + to.size);
  return [from, { start, size: end - start, top }, to];
};

const styleOf = ({ start, size, top }: Span) => ({
  transform: `translate(${start}px, ${top}px)`,
  width: `${size}px`,
});

const chosenIn = (group: HTMLElement): Span | null => {
  const option = group.querySelector<HTMLElement>('[aria-checked="true"]');
  return option && { start: option.offsetLeft, size: option.offsetWidth, top: option.offsetTop };
};
const markerIn = (group: HTMLElement) => group.querySelector<HTMLElement>('.tabs-marker');

/** Where the marker is drawn at this moment, even in the middle of an earlier glide. */
const drawnAt = (group: HTMLElement, marker: HTMLElement): Span => {
  const { left, top, width } = marker.getBoundingClientRect();
  const box = group.getBoundingClientRect();
  return { start: left - box.left - group.clientLeft, size: width, top: top - box.top - group.clientTop };
};

const isElsewhere = (from: Span, to: Span) =>
  Math.max(Math.abs(from.start - to.start), Math.abs(from.size - to.size), Math.abs(from.top - to.top)) > 1;

export const placeMarker = (group: HTMLElement) => {
  const marker = markerIn(group);
  const chosen = chosenIn(group);
  if (marker && chosen) Object.assign(marker.style, styleOf(chosen));
};

export const glideMarker = (group: HTMLElement) => {
  const marker = markerIn(group);
  const to = chosenIn(group);
  if (!marker || !to) return;
  const from = drawnAt(group, marker);
  if (!isElsewhere(from, to)) return;
  const wasPlaced = marker.style.width !== '';
  Object.assign(marker.style, styleOf(to));
  if (!wasPlaced || wantsLessMotion()) return;
  for (const running of marker.getAnimations()) running.cancel();
  const [first, stretched, last] = glideFrames(from, to).map(styleOf);
  marker.animate([{ ...first }, { ...stretched, offset: 0.42 }, { ...last }], {
    duration: 380,
    easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
  });
};

/** Glides now, and keeps the marker in place when the group changes size. Returns how to stop. */
export const followChosen = (group: HTMLElement): (() => void) => {
  glideMarker(group);
  const sizes = new ResizeObserver(() => placeMarker(group));
  sizes.observe(group);
  return () => sizes.disconnect();
};
