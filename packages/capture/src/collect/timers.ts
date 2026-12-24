// Countdowns that press the shopper. The digits may be one piece of text or one element each, so the
// search starts at the digits and widens until the words around them say what is ending.
import { LIST_LIMIT, type Timer } from '@straight-audit/core';
import { encloses, parentOf } from '../page/dom.ts';
import type { Line } from '../page/lines.ts';
import { clean, cut } from '../page/text.ts';
import { isRunSeen, type Reading } from './reading.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const UNITS: readonly (readonly [number, RegExp])[] = [
  [DAY, /^(?:d|days?|din|\u0926\u093f\u0928)$/iu],
  [HOUR, /^(?:h|hrs?|hours?|ghant[ae]|\u0918\u0902\u091f\u0947|\u0918\u0902\u091f\u093e)$/iu],
  [MINUTE, /^(?:m|mins?|minutes?|\u092e\u093f\u0928\u091f)$/iu],
  [SECOND, /^(?:s|secs?|seconds?|\u0938\u0947\u0915\u0902\u0921)$/iu],
];
const sizeOf = (word: string) => UNITS.find(([, words]) => words.test(word))?.[0];

const CLOCK = /(?:(\d{1,3})\s*(?:d|days?)?\s*:\s*)?(?:(\d{1,2})\s*:\s*)?(\d{1,2})\s*:\s*(\d{2})(?!\d|\s*(?:am|pm)\b)/i;

const fromClock = (text: string): number | null => {
  const parts = CLOCK.exec(text)
    ?.slice(1)
    .filter((part) => part !== undefined);
  if (!parts) return null;
  const sizes = [SECOND, MINUTE, HOUR, DAY];
  return parts.toReversed().reduce((sum, part, index) => sum + Number(part) * (sizes[index] ?? 0), 0);
};

/** "02 hrs 14 mins", and also "02 14 59 Hrs Mins Secs", where the names stand in a row below. */
const fromWords = (text: string): number | null => {
  // From the first number on, or the "day" in "Deal of the day" would count as one of the units.
  // "2.5" is one piece and no part of a countdown: a stole can be 2.5 m long.
  // A number that was covered as private is a piece too: the time is then not known, instead of shorter.
  const pieces = text.slice(text.search(/[\d\u2022]/)).match(/\u2022+|\d+(?:[.,]\d+)*|\p{L}[\p{L}\p{M}]*/gu) ?? [];
  const units = pieces.map(sizeOf);
  const named = pieces.flatMap((piece, index) => {
    const size = units[index + 1];
    return /^\d+$/.test(piece) && size !== undefined ? [Number(piece) * size] : [];
  });
  const found = units.filter((size) => size !== undefined);
  // Hours alone are too coarse: "ends in 5 hours" would seem to move by an hour between two visits.
  if (!found.some((size) => size < HOUR)) return null;
  if (areMetres(text, pieces, units)) return null;
  if (named.length === found.length) return named.reduce((sum, part) => sum + part, 0);
  const digits = pieces.filter((piece) => /^\d{1,3}$/.test(piece)).map(Number);
  if (digits.length !== found.length) return null;
  return digits.reduce((sum, digit, index) => sum + digit * (found[index] ?? 0), 0);
};

/** "2 m" is a length as often as a time. It is a time beside hours or seconds, or where the words say so. */
const areMetres = (text: string, pieces: readonly string[], units: readonly (number | undefined)[]): boolean =>
  pieces.every((piece, index) => units[index] === undefined || /^m$/i.test(piece)) &&
  !/\b(?:in|within|for|only|next)\s+\d+\s*m\b|\d\s*m\s+(?:left|remaining|to go)\b/i.test(text);

/** No offer runs for more than a year. A longer number is something else, or too long to count with. */
const A_YEAR = 366 * DAY;

export const readDuration = (text: string): number | null => {
  const duration = fromClock(text) ?? fromWords(text);
  return duration !== null && duration <= A_YEAR ? duration : null;
};

const PRESSING = new RegExp(
  [
    String.raw`\bend(?:s|ing)?\b|\bleft\b|\bremaining\b|\bhurry\b|\bexpir(?:es?|ing|y)\b|\boffer\b|\bsale\b|\bdeal\b|\breserved\b`,
    String.raw`\bheld\b|\bhold(?:ing)?\b|\bsaved? for\b|\bvalid (?:for|till)\b|\blast chance\b|\bclos(?:es?|ing)\b|\btime\b|\bprice\b`,
    String.raw`\b(?:order|buy|book|pay|check ?out|finish|complete)\b.{0,30}\b(?:within|in|before)\b|\bonly for\b|\bgoes? (?:up|back|away)\b`,
    String.raw`\bjaldi\b|\bkhatam\b|\bbaa?ki\b|\bbach[aei]\b|\bsamay\b|\bband\b|\bsirf\b|\bitne\b`,
    '\u092c\u093e\u0915\u0940|\u0938\u092e\u093e\u092a\u094d\u0924|\u0916\u0924\u094d\u092e|\u0916\u093c\u0924\u094d\u092e|\u0911\u092b\u093c?\u0930|\u0938\u0947\u0932|\u091c\u0932\u094d\u0926\u0940|\u0938\u092e\u092f|\u0936\u0947\u0937|\u092c\u0902\u0926|\u0938\u093f\u0930\u094d\u092b|\u092c\u091a[\u0947\u093e\u0940]',
  ].join('|'),
  'iu',
);
const NOT_PRESSING =
  /\b(?:otp|resend)\b|\b(?:new|another|verification|login|security) code\b|\bcode again\b|\b(?:open|opens|timings?|store hours)\b|\bcall us\b/iu;
/** "Open till 21:00", "by 18:30 today": a time of day, not time that is left. */
const TIME_OF_DAY =
  /\b(?:at|by|till|until|from|between|after)\s+\d{1,2}:\d{2}(?![\d:])|(?<![\d:])\d{1,2}:\d{2}\s*(?:-|\u2013|to|hrs|baje|ist|o(?:'|\u2019)clock|today|tonight|tomorrow|daily)(?![\p{L}\p{M}])/iu;
const COUNTS =
  /\d\s*:\s*\d|^\s*\d{1,3}(?:\s+\d{1,3}){0,3}\s*$|(?<![\d.,])\d+\s*(?:h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?|\u092e\u093f\u0928\u091f|\u0918\u0902\u091f[\u093e\u0947]|\u0938\u0947\u0915\u0902\u0921)(?![\p{L}\p{M}])/iu;
const ONLY_DIGITS = /^[\s\d]+$/;

const LONGEST = 200;
const LEVELS = 5;

export interface FoundTimer {
  readonly line: Line;
  readonly box: Element;
  readonly text: string;
  readonly remainingMs: number;
  readonly lines: readonly Line[];
}

/** The lines inside an element, found from one of them. They lie next to each other. */
export const linesAround = (lines: readonly Line[], from: Line, box: Element): Line[] => {
  const isInside = (line: Line | undefined) => {
    const first = line?.runs[0];
    return first !== undefined && encloses(box, first.node);
  };
  let first = from.index;
  let last = from.index;
  while (isInside(lines[first - 1]) && last - first < 40) first -= 1;
  while (isInside(lines[last + 1]) && last - first < 40) last += 1;
  return lines.slice(first, last + 1);
};

const findAround = ({ lines }: Reading, line: Line, used: ReadonlySet<Line>): FoundTimer | null => {
  let box: Element | null = line.block;
  for (let up = 0; box && up < LEVELS; up += 1) {
    const inside = linesAround(lines, line, box);
    const text = clean(inside.map((each) => each.text).join(' '));
    if (text.length > LONGEST || NOT_PRESSING.test(text) || TIME_OF_DAY.test(text)) return null;
    // Sizes such as "38 40 42" are digits too. They must not climb to a countdown that was read already.
    if (inside.some((each) => used.has(each))) return null;
    const remainingMs = readDuration(text);
    if (remainingMs !== null && PRESSING.test(text)) return { line, box, text, remainingMs, lines: inside };
    box = parentOf(box);
  }
  return null;
};

/** A countdown in one line first, and then the ones with an element for every digit. */
const inOrder = (lines: readonly Line[]): Line[] => {
  const counting = lines.filter(({ text }) => COUNTS.test(text));
  return [
    ...counting.filter(({ text }) => !ONLY_DIGITS.test(text)),
    ...counting.filter(({ text }) => ONLY_DIGITS.test(text)),
  ];
};

export const findTimers = (reading: Reading): FoundTimer[] => {
  const used = new Set<Line>();
  const timers: FoundTimer[] = [];
  for (const line of inOrder(reading.lines)) {
    const [first] = line.runs;
    if (used.has(line) || !first || !isRunSeen(reading, first)) continue;
    const timer = findAround(reading, line, used);
    if (!timer) continue;
    for (const each of timer.lines) used.add(each);
    timers.push(timer);
  }
  return timers.sort((left, right) => left.line.index - right.line.index);
};

/** Hours, minutes and seconds. Nobody writes the time of day like that on a shop page. */
const FULL_CLOCK = /(?<![\d:.])\d{1,3}\s*:\s*\d{2}\s*:\s*\d{2}(?![\d:.])/;

/** A clock is on the page and the words around it say nothing that is known here. It was seen and not understood. */
export const hasUnreadClock = (reading: Reading, found: readonly FoundTimer[]): boolean => {
  const read = new Set(found.flatMap(({ lines }) => lines));
  return reading.lines.some((line) => {
    const [first] = line.runs;
    return FULL_CLOCK.test(line.text) && !read.has(line) && first !== undefined && isRunSeen(reading, first);
  });
};

export const readTimers = (reading: Reading, found: readonly FoundTimer[]): Timer[] =>
  found.slice(0, LIST_LIMIT).map(({ line, box, text, remainingMs }, index) => {
    const id = `${reading.id}.t${index + 1}`;
    const digits = line.runs.find((run) => /\d/.test(run.text)) ?? line.runs[0];
    const origin = reading.originOf(digits?.node ?? box, digits ?? reading.page);
    reading.keep(id, box);
    return { id, text: cut(text, LONGEST), remainingMs, origin };
  });
