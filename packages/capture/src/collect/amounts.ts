// Finds where amounts stand in a piece of text. What an amount is worth is decided by `parsePrice` alone.
import { type Paise, parsePrice } from '@straight-audit/core';

export interface Amount {
  readonly start: number;
  readonly end: number;
  /** Exactly as the page writes it, without a minus sign or brackets. */
  readonly shown: string;
  readonly amount: Paise;
  readonly minus: boolean;
}

const MARK = String.raw`(?:\u20b9|\bRs\b\.?|\bINR\b|\u0930\u0941\.?|\u0930\u0942\.?)`;
const NUMBER = String.raw`[\d\u0966-\u096f](?:[\d\u0966-\u096f,]*[\d\u0966-\u096f])?(?:\.[\d\u0966-\u096f]+)?`;
const SCALE = String.raw`(?:\s*(?:lakhs?|lacs?|crores?|cr|k)\b)?`;
const TAIL = String.raw`(?:\s*\/-)?`;
/** A sign after the digits, unless it starts the next price: "Pack of 2 \u20b9499" costs 499 and not 2. */
const AFTER = String.raw`(?:\/-|\s*(?:(?:\u20b9|INR\b|Rs\b\.?)(?!\s*[\d\u0966-\u096f])|rupees\b|\u0930\u0941\u092a\u092f\u0947|\u0930\u0941\u092a\u090f))`;
const SHAPE = new RegExp(
  `${MARK}\\s*[-\u2212]?\\s*${NUMBER}${SCALE}${TAIL}|(?<![\\d,.])${NUMBER}${SCALE}${AFTER}`,
  'giu',
);
const MAYBE = /\u20b9|rs|inr|\/-|rupees|\u0930\u0941|\u0930\u0942/i;

export const mayHoldMoney = (text: string): boolean => MAYBE.test(text);

/** "-₹100", "\u2212 ₹100" and "(₹100)" take away. "Delivery - ₹49" only separates. */
const isMinus = (before: string, shown: string, after: string): boolean =>
  /[-\u2212]\s*[\d\u0966-\u096f]/.test(shown) ||
  /\u2212\s*$/.test(before) ||
  /(?:^|\s)-$|^\s*-\s*$/.test(before) ||
  (/\(\s*$/.test(before) && /^\s*\)/.test(after));

/** "₹499 - ₹999" is a range, and only its start is a price anybody can compare. */
const isRangeEnd = (between: string) => /^\s*(?:[-\u2013\u2014\u2212]|to|se)\s*$/i.test(between);

export const findAmounts = (text: string): Amount[] => {
  if (!mayHoldMoney(text)) return [];
  const found: Amount[] = [];
  let last = -1;
  for (const { 0: shown, index: start } of text.matchAll(SHAPE)) {
    const end = start + shown.length;
    const between = last < 0 ? '' : text.slice(last, start);
    last = end;
    const amount = parsePrice(shown.replace(/[-\u2212]\s*/, ''));
    if (amount === null || !Number.isSafeInteger(amount) || amount < 0 || isRangeEnd(between)) continue;
    found.push({ start, end, shown, amount, minus: isMinus(text.slice(0, start), shown, text.slice(end)) });
  }
  return found;
};

const FREE =
  /^[^\p{L}\p{N}]*(?:free|nil|no charge|no cost|complimentary|muft|\u092e\u0941\u092b\u093c?\u094d\u0924|\u0928\u093f\u0903\u0936\u0941\u0932\u094d\u0915)[^\p{L}\p{N}]*$/iu;
const FREE_AFTER_LABEL =
  /^(.*(?:\b(?:delivery|shipping|gift ?wrap|handling|installation)\b|\u0921\u093f\u0932\u0940\u0935\u0930\u0940).*?)[\s:\u2013-]+(free|\u092e\u0941\u092b\u093c?\u094d\u0924)[^\p{L}\p{N}]*$/iu;

const MAYBE_FREE = /free|nil|no c|compl|muft|\u092e\u0941\u092b|\u0928\u093f\u0903/i;

/** The page says it costs nothing. Answers where the word stands, or null. */
export const findFree = (text: string): { start: number; end: number; shown: string } | null => {
  if (!MAYBE_FREE.test(text)) return null;
  const word = text.trim();
  if (word.length > 60) return null;
  if (FREE.test(word)) return { start: text.indexOf(word), end: text.indexOf(word) + word.length, shown: word };
  const [, label, shown] = FREE_AFTER_LABEL.exec(text) ?? [];
  if (label === undefined || shown === undefined) return null;
  const start = text.lastIndexOf(shown);
  return { start, end: start + shown.length, shown };
};
