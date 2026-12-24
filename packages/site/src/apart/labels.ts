// Where each label sits in its column, so that the cords can end beside it.
import { edgeOf, LABELS, type Room } from './room.ts';

const TOP = 116;
const LARGEST_STEP = 142;
/** Kept free under the labels for the bill. */
const BILL = 178;

export const labelStep = ({ height }: Room, count: number) =>
  Math.min(LARGEST_STEP, (height - TOP - BILL) / Math.max(1, count));

export const labelTops = (room: Room, count: number): number[] =>
  Array.from({ length: count }, (_, index) => TOP + index * labelStep(room, count));

export const labelLeft = (room: Room) => room.width - edgeOf(room) - LABELS;
