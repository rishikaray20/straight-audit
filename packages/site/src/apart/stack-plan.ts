// Lays the payment page back and lifts one sheet a script off it, just far enough apart that no sheet
// hides the row or the name on the one below, and as large as the room allows.
import { type Box, boxAround, liftToClear, type Point, type Pose, project } from './projection.ts';

export const PAGE = { width: 312, height: 600 } as const;
export const ROW = 46;
/** Room under the last row of a sheet for the name of its script. */
export const NAME = 50;

/** One sheet, by the tops of its rows on the page. */
export interface SheetRows {
  readonly tops: readonly number[];
}
export interface SheetPlan {
  readonly lift: number;
  /** How far down the page the sheet reaches. */
  readonly reach: number;
  /** The hole at the right end of its first row, on the screen. */
  readonly end: Point;
}
export interface StackPlan {
  readonly pose: Pose;
  readonly sheets: readonly SheetPlan[];
  readonly outline: Box;
}

const LARGEST = 0.86;
/** Shared by all sheets, so that a few lie well apart and many still fit. */
const LEAST_LIFT = 190;

const reachOf = ({ tops }: SheetRows) => Math.max(0, ...tops) + ROW + NAME;

/** Pixels of the sheet below that are kept clear above its row. */
const CLEAR = 3;

/** How high each sheet has to lie in this pose. The page itself lies at 0. */
const liftsFor = (pose: Pose, own: number, sheets: readonly SheetRows[]) => {
  const lineAt = (top: number, lift: number) => ({ width: PAGE.width, y: top - PAGE.height / 2, lift });
  let below = lineAt(own, 0);
  return sheets.map((sheet) => {
    const edge = lineAt(reachOf(sheet), below.lift + LEAST_LIFT / sheets.length);
    const lift = liftToClear(pose, edge, below, CLEAR);
    below = lineAt(Math.min(...sheet.tops), lift);
    return lift;
  });
};

const corners = (reach: number): Point[] => {
  const [x, y] = [PAGE.width / 2, PAGE.height / 2];
  return [
    { x: -x, y: -y },
    { x, y: -y },
    { x: -x, y: reach - y },
    { x, y: reach - y },
  ];
};

const outlineOf = (pose: Pose, sheets: readonly SheetRows[], lifts: readonly number[]) =>
  boxAround([
    ...corners(PAGE.height).map((corner) => project(pose, corner, 0)),
    ...sheets.flatMap((sheet, index) =>
      corners(reachOf(sheet)).map((corner) => project(pose, corner, lifts[index] ?? 0)),
    ),
  ]);

const PASSES = 6;

/** Finds the largest pose that fits by trying one, measuring it and correcting it a few times. */
const fitInto = (room: Box, centre: Point, own: number, sheets: readonly SheetRows[]) => {
  const eye = { x: room.left + room.width / 2, y: room.top + room.height / 2 };
  let pose: Pose = { centre, scale: LARGEST, move: { x: eye.x - centre.x, y: eye.y - centre.y }, eye };
  for (let pass = 0; pass < PASSES; pass++) {
    const outline = outlineOf(pose, sheets, liftsFor(pose, own, sheets));
    const fit = Math.min(room.width / outline.width, room.height / outline.height);
    const move = {
      x: pose.move.x + eye.x - (outline.left + outline.width / 2),
      y: pose.move.y + eye.y - (outline.top + outline.height / 2),
    };
    pose = { ...pose, scale: Math.min(LARGEST, pose.scale * fit), move };
  }
  return pose;
};

const HOLE = 4;
const rowEnd = (top: number): Point => ({ x: PAGE.width / 2 - HOLE, y: top + ROW / 2 - PAGE.height / 2 });

/** `own` is the top of the shop's own row. `centre` is where the page lies before it moves. */
export const planStack = (room: Box, centre: Point, own: number, sheets: readonly SheetRows[]): StackPlan => {
  const pose = fitInto(room, centre, own, sheets);
  const lifts = liftsFor(pose, own, sheets);
  const plan = (rows: SheetRows, lift: number, reach: number): SheetPlan => ({
    lift,
    reach,
    end: project(pose, rowEnd(rows.tops[0] ?? 0), lift),
  });
  return {
    pose,
    sheets: [
      plan({ tops: [own] }, 0, PAGE.height),
      ...sheets.map((sheet, index) => plan(sheet, lifts[index] ?? 0, reachOf(sheet))),
    ],
    outline: outlineOf(pose, sheets, lifts),
  };
};
