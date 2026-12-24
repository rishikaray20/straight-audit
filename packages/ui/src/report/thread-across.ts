// Lays a journey out across a page. Each thing found gets a cell of its own, so no label can lie on
// another. When there is no room for all of them, the least important are left out and counted.
import type { Paise } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { DeepPoint } from '../thread/geometry.ts';
import { GRIP, STAND_OFF } from '../thread/knot.ts';
import { cordAcross, type Turn } from './cord-across.ts';
import { fitAmount, writeAmount } from './fitted-amount.tsx';
import { climbOf, importance, type JourneyMark, type JourneyStop } from './journey-thread.ts';

export interface AcrossRoom {
  readonly width: number;
  /** The page's own margin, and how far text stands in from a crease. */
  readonly side: number;
  readonly inset: number;
  readonly weight: number;
  readonly radius: number;
  /** The furthest the price may move the cord. */
  readonly reach: number;
}
export interface DrawnMark {
  readonly mark: JourneyMark;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  /** From the top of the knot to where its words begin. */
  readonly wordsAt: number;
  /** `large` is the display face, `small` the text face, `none` when neither has room. */
  readonly amount: 'large' | 'small' | 'none';
  readonly name: 'shown' | 'none';
}
export interface DrawnStop {
  readonly stop: JourneyStop;
  readonly left: number;
  readonly width: number;
  readonly name: 'shown' | 'none';
  readonly total: 'shown' | 'none';
  readonly marks: readonly DrawnMark[];
}
export interface DrawnThread {
  readonly height: number;
  readonly path: readonly DeepPoint[];
  readonly stops: readonly DrawnStop[];
  /** Where the row of step names begins. */
  readonly stopsAt: number;
  /** How many labels had no room. */
  readonly hidden: number;
}

/** A finger needs this much, and so does the smallest knot with its words. */
const SMALLEST_CELL = 46;
const GAP = 8;
export const LARGE_AMOUNT = 30;
const NAME_LINES = 40;
const STOP_ROW = 68;
/** A character of a step's name, and what a short word needs on top. Measured in Chromium with every name. */
const NAME_LETTER = { width: 7.8, spare: 3 };

/** Totals along the foot of the thread are always in the text face. */
const fitsSmall = (amount: Paise, room: number) => fitAmount(writeAmount(amount, 'price'), 0, room) !== null;
const widestWord = (text: string) =>
  Math.max(...text.split(' ').map((word) => word.length)) * NAME_LETTER.width + NAME_LETTER.spare;

const cellsOf = (stops: readonly JourneyStop[]) => stops.reduce((sum, { marks }) => sum + Math.max(1, marks.length), 0);

const isQuiet = (stop: JourneyStop, index: number, all: readonly JourneyStop[]) =>
  index > 0 && index < all.length - 1 && stop.marks.length === 0 && stop.total === all[index - 1]?.total;

/** The least important mark goes first. */
const dropMarks = (stops: readonly JourneyStop[], most: number): JourneyStop[] => {
  const going = stops.flatMap(({ marks }) => marks).sort((left, right) => importance(left) - importance(right));
  let kept = [...stops];
  for (const mark of going) {
    if (cellsOf(kept) <= most) break;
    kept = kept.map((stop) => ({ ...stop, marks: stop.marks.filter((other) => other !== mark) }));
  }
  return kept;
};

const dropStops = (
  stops: readonly JourneyStop[],
  most: number,
  mayGo: (stop: JourneyStop, index: number, all: readonly JourneyStop[]) => boolean,
): JourneyStop[] => {
  let spare = cellsOf(stops) - most;
  return stops.filter((stop, index, all) => !(mayGo(stop, index, all) && spare-- > 0));
};

const isBetween = (_: JourneyStop, index: number, all: readonly JourneyStop[]) => index > 0 && index < all.length - 1;

/** Steps where nothing happened go first, then the smallest findings, then the steps in between. */
export const fitStops = (stops: readonly JourneyStop[], most: number): JourneyStop[] =>
  dropStops(dropMarks(dropStops(stops, most, isQuiet), most), most, isBetween);

const labelsOf = (stops: readonly JourneyStop[]) =>
  stops.length + stops.reduce((sum, { marks }) => sum + marks.length, 0);

interface Cell {
  readonly left: number;
  readonly width: number;
}

const cellsAcross = (count: number, { width, side, inset }: AcrossRoom): Cell[] =>
  Array.from({ length: count }, (_, index) => {
    const left = index === 0 ? side : Math.max(side, (width * index) / count + inset);
    const right = index === count - 1 ? width - side : (width * (index + 1)) / count + inset - GAP;
    return { left, width: right - left };
  });

/** The price before and after each mark of one stop. The last one takes what is left of the climb. */
const levelsOf = (marks: readonly JourneyMark[], before: number, after: number): number[] => {
  const amounts = marks.map(({ amount }) => Math.abs(amount ?? 0));
  const all = amounts.reduce((sum, amount) => sum + amount, 0);
  let sum = 0;
  return amounts.map((amount, index) => {
    sum += amount;
    return index === marks.length - 1 || all === 0 ? after : before + (after - before) * (sum / all);
  });
};

const amountFace = (amount: Paise | null, room: number): DrawnMark['amount'] => {
  const size = amount === null ? null : fitAmount(writeAmount(amount, 'added'), LARGE_AMOUNT, room);
  return typeof size === 'number' ? 'large' : (size ?? 'none');
};

interface Placing {
  readonly room: AcrossRoom;
  readonly base: number;
  readonly radius: number;
  /** How much of the run a change of price takes. */
  readonly slope: number;
}

const KNOT_IN = 4;

/** The knot is tied at `level`. Its words hang under the cord where it lies lowest in this cell. */
const placeMark = (mark: JourneyMark, cell: Cell, level: number, lowest: number, placing: Placing): DrawnMark => {
  const { radius, room } = placing;
  const top = level - radius * (1 + STAND_OFF) - room.weight;
  return {
    mark,
    left: cell.left,
    width: cell.width,
    top,
    wordsAt: lowest + room.weight + 6 - top,
    amount: amountFace(mark.amount, cell.width),
    name: cell.width >= SMALLEST_CELL * 1.4 ? 'shown' : 'none',
  };
};

const placeStop = (stop: JourneyStop, cells: readonly Cell[], marks: readonly DrawnMark[]): DrawnStop => {
  const first = cells[0] ?? { left: 0, width: 0 };
  const last = cells.at(-1) ?? first;
  const width = last.left + last.width - first.left;
  return {
    stop,
    marks,
    left: first.left,
    width,
    name: widestWord(say(`stage.${stop.stage}`)) <= width ? 'shown' : 'none',
    total: stop.total !== null && fitsSmall(stop.total, width) ? 'shown' : 'none',
  };
};

/** The cord climbs before a cell and sinks inside it, so that it never crosses the words under it. */
const slopeBeside = (left: number, room: number, before: number, after: number): Turn[] => {
  const half = room / 2;
  if (before === after) return [];
  return [{ kind: 'slope', x: after < before ? left - half : left + half, half, before, after }];
};

interface Laid {
  readonly turns: Turn[];
  readonly stops: DrawnStop[];
}
interface Step {
  readonly cell: Cell;
  readonly before: number;
  readonly after: number;
}

const tieMark = (mark: JourneyMark, { cell, before, after }: Step, placing: Placing) => {
  const half = GRIP * placing.radius;
  const from = cell.left - KNOT_IN;
  const climbs = after < before;
  const level = climbs ? after : before;
  const slope = slopeBeside(climbs ? from : from + half * 2, placing.slope, before, after);
  const tied: Turn = { kind: mark.strength === 'found' ? 'knot' : 'loop', x: from + half, half, y: level };
  return {
    turns: climbs ? [...slope, tied] : [tied, ...slope],
    mark: placeMark(mark, cell, level, after, placing),
  };
};

const layStop = (stop: JourneyStop, own: readonly Cell[], before: number, after: number, placing: Placing) => {
  const levels = levelsOf(stop.marks, before, after);
  const tied = stop.marks.flatMap((mark, index) => {
    const cell = own[index];
    const level = levels[index] ?? after;
    return cell ? [tieMark(mark, { cell, before: levels[index - 1] ?? before, after: level }, placing)] : [];
  });
  const [first] = own;
  const slopes = first && tied.length === 0 ? slopeBeside(first.left, placing.slope, before, after) : [];
  return {
    turns: [...tied.flatMap(({ turns }) => turns), ...slopes],
    stop: placeStop(
      stop,
      own,
      tied.map(({ mark }) => mark),
    ),
  };
};

const lay = (stops: readonly JourneyStop[], climbs: readonly number[], cells: Cell[], placing: Placing): Laid => {
  const laid: Laid = { turns: [], stops: [] };
  let before = placing.base;
  let next = 0;
  stops.forEach((stop, index) => {
    const own = cells.slice(next, next + Math.max(1, stop.marks.length));
    const after = placing.base - (climbs[index] ?? 0);
    const { turns, stop: placed } = layStop(stop, own, before, after, placing);
    laid.turns.push(...turns);
    laid.stops.push(placed);
    next += own.length;
    before = after;
  });
  return laid;
};

const marksOf = (stops: readonly DrawnStop[]) => stops.flatMap(({ marks }) => marks);

const isWhole = ({ mark, amount, name }: DrawnMark) => name === 'shown' && (mark.amount === null || amount !== 'none');
const isNamed = ({ stop, name, total }: DrawnStop) => name === 'shown' && (stop.total === null || total === 'shown');

const missingLabels = (stops: readonly DrawnStop[]) =>
  marksOf(stops).filter((mark) => !isWhole(mark)).length + stops.filter((stop) => !isNamed(stop)).length;

const wordsHeight = ({ amount, name }: DrawnMark) =>
  (amount === 'none' ? 0 : LARGE_AMOUNT + 4) + (name === 'none' ? 0 : NAME_LINES);

export const layAcross = (all: readonly JourneyStop[], room: AcrossRoom): DrawnThread => {
  const { width, side, weight, radius, reach } = room;
  const stops = fitStops(all, Math.max(2, Math.floor((width - side) / SMALLEST_CELL)));
  const cells = cellsAcross(cellsOf(stops), room);
  const narrowest = Math.min(...cells.map((cell) => cell.width), Number.POSITIVE_INFINITY);
  const climbs = climbOf(
    stops.map(({ total }) => total),
    reach,
  );
  const fitted = Math.min(radius, (narrowest * 0.8) / (2 * GRIP));
  const base = Math.max(...climbs, 0) + fitted * (1 + STAND_OFF) + weight * 2;
  const slope = Math.min(radius * 2.4, Math.max(GAP, narrowest - 2 * GRIP * fitted));
  const laid = lay(stops, climbs, cells, { room, base, radius: fitted, slope });
  const lowest = base - Math.min(...climbs, 0) + weight + 10;
  const stopsAt =
    Math.max(lowest, ...marksOf(laid.stops).map((mark) => mark.top + mark.wordsAt + wordsHeight(mark))) + 10;
  return {
    height: stopsAt + STOP_ROW,
    path: cordAcross(laid.turns, { from: 0, to: width - side - weight * 4, start: base, hold: 'slack' }),
    stops: laid.stops,
    stopsAt,
    hidden: labelsOf(all) - labelsOf(stops) + missingLabels(laid.stops),
  };
};
