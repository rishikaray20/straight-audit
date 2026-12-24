// How much of the scene the lifted page may use, and where the page lies before it moves.
import type { Box, Point } from './projection.ts';
import { PAGE } from './stack-plan.ts';

export interface Room {
  readonly width: number;
  readonly height: number;
}

/** These match the style sheet: the page starts exactly where the practice shop stands. */
const EDGE = 64;
const WIDEST = 1440;
const TOP = 112;
const HEADING = 246;
export const LABELS = 372;

export const edgeOf = ({ width }: Room) => Math.max(EDGE, (width - WIDEST) / 2);

const acrossRoom = (room: Room) => {
  const edge = edgeOf(room);
  const right = room.width - edge - LABELS - 150;
  return {
    box: { left: edge - 24, top: HEADING, width: right - edge + 24, height: room.height - HEADING - 28 },
    centre: { x: edge + PAGE.width / 2, y: TOP + PAGE.height / 2 },
  };
};

/** On a narrow screen the page has a room of its own under the heading. */
const downRoom = ({ width, height }: Room) => ({
  box: { left: 10, top: 10, width: width - 20, height: height - 20 },
  centre: { x: width / 2, y: height / 2 },
});

export const stackRoom = (room: Room, axis: 'across' | 'down'): { readonly box: Box; readonly centre: Point } =>
  axis === 'across' ? acrossRoom(room) : downRoom(room);
