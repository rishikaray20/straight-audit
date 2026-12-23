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
  const pieces = text.slice(text.search(/\d/)).match(/\d+|\p{L}[\p{L}\p{M}]*/gu) ?? [];
  const units = pieces.map(sizeOf);
  const named = pieces.flatMap((piece, index) => {
    const size = units[index + 1];
    return /^\d+$/.test(piece) && size !== undefined ? [Number(piece) * size] : [];
  });
  const found = units.filter((size) => size !== undefined);
  // Hours alone are too coarse: "ends in 5 hours" would seem to move by an hour between two visits.
  if (!found.some((size) => size < HOUR)) return null;
  if (named.length === found.length) return named.reduce((sum, part) => sum + part, 0);
  const digits = pieces.filter((piece) => /^\d{1,3}$/.test(piece)).map(Number);
  if (digits.length !== found.length) return null;
  return digits.reduce((sum, digit, index) => sum + digit * (found[index] ?? 0), 0);
};

export const readDuration = (text: string): number | null => fromClock(text) ?? fromWords(text);

const PRESSING =
  /\bend(?:s|ing)?\b|\bleft\b|\bremaining\b|\bhurry\b|\bexpir(?:es?|ing|y)\b|\boffer\b|\bsale\b|\bdeal\b|\breserved\b|\bheld\b|\bhold(?:ing)?\b|\bvalid (?:for|till)\b|\blast chance\b|\border within\b|\bjaldi\b|\bkhatam\b|\bbaa?ki\b|\bbach[ae]\b|\u092c\u093e\u0915\u0940|\u0938\u092e\u093e\u092a\u094d\u0924|\u0916\u0924\u094d\u092e|\u0911\u092b\u093c?\u0930|\u0938\u0947\u0932|\u091c\u0932\u094d\u0926\u0940/iu;
const NOT_PRESSING = /\b(?:otp|resend|code)\b|\b(?:open|opens|timings?|store hours)\b|\bcall us\b/iu;
const COUNTS =
  /\d\s*:\s*\d|^\s*\d{1,3}(?:\s+\d{1,3}){0,3}\s*$|\d\s*(?:h|hrs?|m|mins?|minutes?|s|secs?|seconds?|\u092e\u093f\u0928\u091f)\b/iu;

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

const findAround = ({ lines }: Reading, line: Line): FoundTimer | null => {
  let box: Element | null = line.block;
  for (let up = 0; box && up < LEVELS; up += 1) {
    const inside = linesAround(lines, line, box);
    const text = clean(inside.map((each) => each.text).join(' '));
    if (text.length > LONGEST || NOT_PRESSING.test(text)) return null;
    const remainingMs = readDuration(text);
    if (remainingMs !== null && PRESSING.test(text)) return { line, box, text, remainingMs, lines: inside };
    box = parentOf(box);
  }
  return null;
};

export const findTimers = (reading: Reading): FoundTimer[] => {
  const used = new Set<Line>();
  const timers: FoundTimer[] = [];
  for (const line of reading.lines) {
    const [first] = line.runs;
    if (used.has(line) || !COUNTS.test(line.text) || !first || !isRunSeen(reading, first)) continue;
    const timer = findAround(reading, line);
    if (!timer) continue;
    for (const each of timer.lines) used.add(each);
    timers.push(timer);
  }
  return timers;
};

export const readTimers = (reading: Reading, found: readonly FoundTimer[]): Timer[] =>
  found.slice(0, LIST_LIMIT).map(({ line, box, text, remainingMs }, index) => {
    const id = `${reading.id}.t${index + 1}`;
    const digits = line.runs.find((run) => /\d/.test(run.text)) ?? line.runs[0];
    const origin = reading.originOf(digits?.node ?? box, digits ?? reading.page);
    reading.keep(id, box);
    return { id, text: cut(text, LONGEST), remainingMs, origin };
  });
