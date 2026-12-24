// Where to cut a screenshot, and where to write the sizes of what is marked in it. All in the page's
// own pixels, so the picture can be shown at any width with nothing moving against anything else.
import type { Observation, Rect, ShotRef } from '@straight-audit/core';
import { type Placed, placedAt, placeRef } from './refs.ts';

export interface SizeTag extends Rect {
  readonly text: string;
}
export interface Outline {
  readonly rect: Rect;
  readonly button?: Placed['button'];
  /** Null when there is no free place beside it. The list under the picture still has the size. */
  readonly tag: SizeTag | null;
  readonly tagSide: 'under' | 'over';
}
export interface Picture {
  readonly crop: Rect;
  readonly whole: { readonly w: number; readonly h: number };
  readonly outlines: readonly Outline[];
  /** Buttons that were measured but lie outside the picture. */
  readonly outside: readonly Placed[];
  readonly letter: number;
  /** The widest it is shown, in CSS pixels. */
  readonly widest: number;
}

const SMALLEST_CROP = { w: 360, h: 190 };
const MARGIN = { x: 26, y: 46 };
const WIDEST = 560;
const TALLEST = 560;
/** With nothing to point at, the step is shown small, as a reminder of which page it was. */
const WIDEST_UNMARKED = 340;
/** The room a picture has on the narrowest screen, and the smallest letter allowed there. */
const NARROWEST = 296;
const SMALLEST_LETTER = 15;
const MOST_OUTLINES = 4;

const right = ({ x, w }: Rect) => x + w;
const bottom = ({ y, h }: Rect) => y + h;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export const overlaps = (a: Rect, b: Rect) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);

const around = (rects: readonly Rect[]): Rect => {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return { x, y, w: Math.max(...rects.map(right)) - x, h: Math.max(...rects.map(bottom)) - y };
};

/** A part of the picture that holds all of these with some of the page around them. */
export const cropAround = (rects: readonly Rect[], whole: { w: number; h: number }): Rect => {
  if (rects.length === 0) return { x: 0, y: 0, w: whole.w, h: Math.min(whole.h, whole.w) };
  const union = around(rects);
  const w = Math.min(whole.w, Math.max(SMALLEST_CROP.w, union.w + MARGIN.x * 2));
  const h = Math.min(whole.h, Math.max(SMALLEST_CROP.h, union.h + MARGIN.y * 2));
  return {
    x: clamp(union.x + union.w / 2 - w / 2, 0, whole.w - w),
    y: clamp(union.y + union.h / 2 - h / 2, 0, whole.h - h),
    w,
    h,
  };
};

const isInside = ({ w, h }: { w: number; h: number }, rect: Rect) =>
  rect.w > 0 && rect.h > 0 && rect.x >= 0 && rect.y >= 0 && right(rect) <= w + 1 && bottom(rect) <= h + 1;

const isWithin = (crop: Rect, rect: Rect) =>
  rect.x >= crop.x && rect.y >= crop.y && right(rect) <= right(crop) && bottom(rect) <= bottom(crop);

const sizeText = ({ w, h }: Rect) => `${w} \u00d7 ${h}`;

const spotFor = (rect: Rect, crop: Rect, letter: number, side: Outline['tagSide']): SizeTag => {
  const text = sizeText(rect);
  const w = text.length * letter * 0.58 + letter * 0.7;
  const h = letter * 1.4;
  const x = clamp(rect.x + rect.w / 2 - w / 2, crop.x, right(crop) - w);
  return { text, x, y: side === 'under' ? bottom(rect) + letter * 0.25 : rect.y - h - letter * 0.25, w, h };
};

const tagFor = (rect: Rect, crop: Rect, letter: number, taken: readonly Rect[]): Pick<Outline, 'tag' | 'tagSide'> => {
  for (const tagSide of ['under', 'over'] as const) {
    const tag = spotFor(rect, crop, letter, tagSide);
    if (isWithin(crop, tag) && !taken.some((other) => overlaps(other, tag))) return { tag, tagSide };
  }
  return { tag: null, tagSide: 'under' };
};

const withTags = (placed: readonly Placed[], crop: Rect, letter: number): Outline[] => {
  const taken = placed.map(({ rect }) => rect);
  return placed.map(({ rect, button }) => {
    if (!button) return { rect, tag: null, tagSide: 'under' };
    const { tag, tagSide } = tagFor(rect, crop, letter, taken);
    if (tag) taken.push(tag);
    return { rect, button, tag, tagSide };
  });
};

/** What a finding rests on, as far as it has a place on the step it was seen at. */
export const placedFor = (seen: Observation, at: string, records: readonly string[]): Placed[] =>
  records
    .filter((ref) => placeRef(ref).purpose === placeRef(at).purpose)
    .flatMap((ref) => placedAt(seen, ref) ?? [])
    .slice(0, MOST_OUTLINES);

/** The picture for one finding: the step it was seen at, and the records it rests on. */
export const planPicture = (seen: Observation, shot: ShotRef, at: string, records: readonly string[]): Picture => {
  const scale = shot.scale > 0 ? shot.scale : 1;
  const whole = { w: Math.max(1, shot.w / scale), h: Math.max(1, shot.h / scale) };
  const placed = placedFor(seen, at, records);
  const inside = placed.filter(({ rect }) => isInside(whole, rect));
  const crop = cropAround(
    inside.map(({ rect }) => rect),
    whole,
  );
  const widest = Math.min(inside.length > 0 ? WIDEST : WIDEST_UNMARKED, (TALLEST * crop.w) / crop.h);
  const letter = (SMALLEST_LETTER * crop.w) / Math.min(NARROWEST, widest);
  return {
    crop,
    whole,
    letter,
    widest,
    outlines: withTags(inside, crop, letter),
    outside: placed.filter((item) => !inside.includes(item)),
  };
};
