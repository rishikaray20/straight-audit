// Moves one marker between the options of a group. It stretches towards the new option, then settles.
import { wantsLessMotion } from './motion.ts';

export interface Span {
  readonly start: number;
  readonly size: number;
}

/** Where the marker is at the start, in the middle and at the end of a glide. */
export const glideFrames = (from: Span, to: Span): readonly [Span, Span, Span] => {
  const start = Math.min(from.start, to.start);
  const end = Math.max(from.start + from.size, to.start + to.size);
  return [from, { start, size: end - start }, to];
};

const styleOf = ({ start, size }: Span) => ({ transform: `translateX(${start}px)`, width: `${size}px` });

const chosenIn = (group: HTMLElement): Span | null => {
  const option = group.querySelector<HTMLElement>('[aria-checked="true"]');
  return option && { start: option.offsetLeft, size: option.offsetWidth };
};
const markerIn = (group: HTMLElement) => group.querySelector<HTMLElement>('.tabs-marker');

/** Where the marker is drawn at this moment, even in the middle of an earlier glide. */
const drawnAt = (group: HTMLElement, marker: HTMLElement): Span => {
  const { left, width } = marker.getBoundingClientRect();
  return { start: left - group.getBoundingClientRect().left - group.clientLeft, size: width };
};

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
  const moved = Math.abs(from.start - to.start) > 1 || Math.abs(from.size - to.size) > 1;
  if (!moved) return;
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
