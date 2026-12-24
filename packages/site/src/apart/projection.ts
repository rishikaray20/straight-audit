// Where a point of a tilted sheet lands on the screen. It follows the same steps as the style sheet:
// scale, turn, lay back, move, then look at it from a distance. The cords need it to find their rows.
export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
/** How the stack lies. Positions are pixels of the scene it is in. */
export interface Pose {
  /** Centre of the page before anything moves it. */
  readonly centre: Point;
  readonly scale: number;
  readonly move: Point;
  /** The point the scene is looked at from. */
  readonly eye: Point;
}

export const TILT = { back: 54, turn: -38, distance: 1900 } as const;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const [BACK, TURN] = [radians(TILT.back), radians(TILT.turn)];

/** `x` and `y` are measured from the centre of the sheet, `lift` from the page it was lifted from. */
export const project = ({ centre, scale, move, eye }: Pose, { x, y }: Point, lift: number): Point => {
  const across = (x * Math.cos(TURN) - y * Math.sin(TURN)) * scale;
  const down = (x * Math.sin(TURN) + y * Math.cos(TURN)) * scale;
  const towards = down * Math.sin(BACK) + lift * Math.cos(BACK);
  const size = TILT.distance / (TILT.distance - towards);
  return {
    x: eye.x + (centre.x + move.x + across - eye.x) * size,
    y: eye.y + (centre.y + move.y + down * Math.cos(BACK) - lift * Math.sin(BACK) - eye.y) * size,
  };
};

/** Height on the screen of a line across a sheet, where it passes one place. */
const heightAt = ([left, right]: readonly [Point, Point], x: number) =>
  left.y + ((right.y - left.y) * (x - left.x)) / (right.x - left.x);

/** A line across a sheet of this width, `y` from its middle. */
export interface Line {
  readonly width: number;
  readonly y: number;
  readonly lift: number;
}
const across = (pose: Pose, { width, y, lift }: Line): readonly [Point, Point] => [
  project(pose, { x: -width / 2, y }, lift),
  project(pose, { x: width / 2, y }, lift),
];

/** How far a sheet has to rise from `edge.lift` so that its lower edge clears a line on a sheet below
 *  it, measured on the screen at both ends of that line. */
export const liftToClear = (pose: Pose, edge: Line, line: Line, clear: number): number => {
  const [left, right] = across(pose, line);
  let lift = edge.lift;
  // Each round rises by what is still covered. The third has only a fraction of a pixel left to do.
  for (let round = 0; round < 3; round++) {
    const ends = across(pose, { ...edge, lift });
    const covered = Math.max(heightAt(ends, left.x) - left.y, heightAt(ends, right.x) - right.y) + clear;
    lift += Math.max(0, covered) / Math.sin(BACK);
  }
  return lift;
};

export const boxAround = (points: readonly Point[]): Box => {
  const left = Math.min(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  return {
    left,
    top,
    width: Math.max(...points.map(({ x }) => x)) - left,
    height: Math.max(...points.map(({ y }) => y)) - top,
  };
};
