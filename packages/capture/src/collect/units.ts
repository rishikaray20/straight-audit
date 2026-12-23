// Turns the runs of a page into words and prices. A price can be one run, part of one, or several:
// a rupee sign, digits and paise each in their own element, or a sign drawn by the style sheet.
import type { Paise } from '@straight-audit/core';
import { attributeOf, isElement, parentOf, previousSiblingOf, tagOf } from '../page/dom.ts';
import { hasRun, type Run } from '../page/walk.ts';
import { type Amount, findAmounts, findFree, mayHoldMoney } from './amounts.ts';
import { isRunSeen, type Reading } from './reading.ts';

export interface Unit {
  readonly run: Run;
  /** The smallest element that holds all of it. */
  readonly element: Element;
  readonly shown: string;
  readonly amount: Paise;
  readonly minus: boolean;
  readonly free: boolean;
}

export interface Token {
  readonly at: number;
  readonly run: Run;
  /** Words as the page has them. Empty for a price. */
  readonly text: string;
  readonly unit?: Unit;
  /** Whether it could name something. Worked out when first asked, because it is asked often. */
  real?: boolean;
}

const NONE = 0 as Paise;
const DIGITS = /^\s*[-\u2212]?\s*(?:\d+|\d{1,3}(?:,\d{2,3})+)(?:\.\d{1,2})?\s*(?:\/-)?\s*$/;
const PIECE = /^[\s\d,.\u0966-\u096f-]+(?:\/-)?\s*$/;
const LONGEST_SPLIT = 5;

/** The smallest element around both ends of a price that is split over several. */
const around = (first: Run, last: Run): Element | null => {
  let box: Element | null = first.parent;
  for (let up = 0; box && up < 4; up += 1) {
    if (hasRun(box, last)) return box;
    box = parentOf(box);
  }
  return null;
};

const RAISED = new Set(['sup', 'sub', 'small']);

/** Paise set small beside the rupees: "1,299" and a raised "00". */
const isRaised = ({ look }: Reading, run: Run, beside: Run): boolean =>
  RAISED.has(tagOf(run.parent)) ||
  Number.parseFloat(look.styleOf(run.parent).fontSize) < Number.parseFloat(look.styleOf(beside.parent).fontSize);

const joinRun = (reading: Reading, text: string, run: Run, previous: Run): string | null => {
  if (!PIECE.test(run.text)) return null;
  const piece = run.text.trim();
  const isPaise = /^\d\d$/.test(piece) && /\d$/.test(text.trim());
  if (!isPaise) return text + piece;
  return /\.\d*$/.test(text) || !isRaised(reading, run, previous) ? null : `${text.trim()}.${piece}`;
};

interface Joined {
  readonly amount: Amount;
  readonly element: Element;
  readonly last: number;
}

/** Follows a price into the next runs for as long as they go on with it. */
const joinSplit = (reading: Reading, from: Run): Joined | null => {
  const { runs } = reading.page;
  let text = from.text.trimEnd();
  let best: Joined | null = null;
  for (let index = from.index + 1; index <= from.index + LONGEST_SPLIT; index += 1) {
    const run = runs[index];
    const element = run ? around(from, run) : null;
    const joined = run && element ? joinRun(reading, text, run, runs[index - 1] ?? from) : null;
    if (joined === null || !element) break;
    text = joined;
    const amount = findAmounts(text).at(-1);
    if (amount && amount.end === text.length) best = { amount, element, last: index };
  }
  return best;
};

const DRAWN = /\u20b9|\brs\b|\binr\b/i;

/** Digits with the rupee sign drawn beside them by the style sheet or an icon font. */
const hasDrawnMark = (run: Run): boolean => {
  if (DRAWN.test(getComputedStyle(run.parent, '::before').content)) return true;
  const beside = previousSiblingOf(run.node) ?? previousSiblingOf(run.parent);
  return isElement(beside) && /rupee|\binr\b/i.test(attributeOf(beside, 'class') ?? '');
};

const toUnit = (run: Run, element: Element, { shown, amount, minus }: Omit<Amount, 'start' | 'end'>): Unit => ({
  run,
  element,
  shown,
  amount,
  minus,
  free: false,
});

interface Part {
  readonly start: number;
  readonly end: number;
  readonly unit: Unit;
}

/** The prices inside one run, and how many of the following runs belong to the last of them. */
const partsOf = (reading: Reading, run: Run): { parts: Part[]; last: number } => {
  const whole = (parts: Part[], last = run.index) => ({ parts, last });
  const free = findFree(run.text);
  if (free) {
    const unit = { run, element: run.parent, shown: free.shown, amount: NONE, minus: false, free: true };
    return whole([{ start: free.start, end: free.end, unit }]);
  }
  if (DIGITS.test(run.text) && /\d{2}/.test(run.text) && hasDrawnMark(run)) {
    const [amount] = findAmounts(`\u20b9${run.text.trim().replace(/^[-\u2212]\s*/, '')}`);
    const minus = /^\s*[-\u2212]/.test(run.text);
    const shown = run.text.trim();
    return whole(
      amount ? [{ start: 0, end: run.text.length, unit: toUnit(run, run.parent, { ...amount, minus, shown }) }] : [],
    );
  }
  if (!mayHoldMoney(run.text)) return whole([]);
  const amounts = findAmounts(run.text);
  const last = amounts.at(-1);
  const isOpenEnded = !last || run.text.slice(last.end).trim() === '';
  const split = isOpenEnded ? joinSplit(reading, run) : null;
  const inside = (split ? amounts.slice(0, -1) : amounts).map((amount) => ({
    start: amount.start,
    end: amount.end,
    unit: toUnit(run, run.parent, amount),
  }));
  if (!split) return whole(inside);
  const start = last ? last.start : Math.max(0, run.text.search(/\u20b9|rs|inr|\u0930/i));
  return whole(
    [...inside, { start, end: run.text.length, unit: toUnit(run, split.element, split.amount) }],
    split.last,
  );
};

const MOST_WORDS = 400;
/** What stands next to a price decides what it is. The middle of a long text is far from any price. */
const endsOf = (text: string): string =>
  text.length <= MOST_WORDS ? text : `${text.slice(0, MOST_WORDS / 2)} ${text.slice(-MOST_WORDS / 2)}`;

/** A minus sign in an element of its own, just before the price. */
const isLoneMinus = (token: Token | undefined) =>
  token !== undefined && token.unit === undefined && /^\s*[-\u2212]\s*$/.test(token.text);

/** A price written once for the eye and once for a screen reader. The hidden one is whole, so it is right. */
const correct = (unit: Unit, hidden: readonly Unit[]): Unit => {
  const digits = (text: string) => text.replace(/\D/g, '');
  const twin = hidden.find(
    (other) =>
      Math.abs(other.run.index - unit.run.index) <= LONGEST_SPLIT &&
      other.amount !== unit.amount &&
      digits(other.shown).startsWith(digits(unit.shown)) &&
      digits(other.shown).length - digits(unit.shown).length <= 2,
  );
  return twin ? { ...unit, amount: twin.amount, shown: twin.shown } : unit;
};

export const readTokens = (reading: Reading): Token[] => {
  const tokens: Token[] = [];
  const hidden: Unit[] = [];
  const { runs } = reading.page;
  const addWords = (run: Run, text: string) => {
    if (/\S/.test(text)) tokens.push({ at: tokens.length, run, text: endsOf(text) });
  };
  const addUnit = (unit: Unit) => {
    if (!isRunSeen(reading, unit.run)) {
      hidden.push(unit);
      return;
    }
    const minus = unit.minus || isLoneMinus(tokens.at(-1));
    tokens.push({ at: tokens.length, run: unit.run, text: '', unit: { ...unit, minus } });
  };
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index];
    if (!run) break;
    const { parts, last } = partsOf(reading, run);
    let from = 0;
    for (const { start, end, unit } of parts) {
      addWords(run, run.text.slice(from, start));
      addUnit(unit);
      from = end;
    }
    addWords(run, run.text.slice(from));
    index = last;
  }
  if (hidden.length === 0) return tokens;
  return tokens.map((token) => (token.unit ? { ...token, unit: correct(token.unit, hidden) } : token));
};
