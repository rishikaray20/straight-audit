import type { Paise } from '../contract/index.ts';
import { findPrices } from './price.ts';

/** A price read across neighbouring elements. `from` and `to` are the first and last piece it uses. */
export interface PiecePrice {
  readonly amount: Paise;
  readonly minus: boolean;
  readonly from: number;
  readonly to: number;
}

const LONE_MARK = /^\s*[-\u2212\u2013]?\s*(?:[\u20b9\u20a8]|(?:rs|inr|रु)\.?)\s*$/iu;
const LONE_DASH = /^\s*[-\u2212\u2013]\s*$/;
const LONE_POINT = /^\s*\.\s*$/;

/**
 * What goes between two pieces. Mostly a space, so "1,299" beside "50% off" stays two numbers. A point, or a
 * minus on its own, touches what follows. When the rupee sign has its own element, two digits after the
 * rupees are paise set small, a common way to draw a price.
 */
const joinWith = (mark: string, left: string, right: string): string => {
  if (LONE_POINT.test(left) || LONE_DASH.test(left) || /^\s*\.(?:\d|\s*$)/.test(right)) return '';
  const drawnApart = LONE_MARK.test(mark) && /^\d\d$/.test(right.trim());
  if (!drawnApart) return ' ';
  return left.trimEnd().endsWith('.') ? '' : '.';
};

/** Reads prices whose sign, rupees and paise sit in separate elements. */
export const findPiecePrices = (pieces: readonly string[]): PiecePrice[] => {
  const ends: number[] = [];
  let [text, mark, left] = ['', '', ''];
  for (const piece of pieces) {
    text += joinWith(mark, left, piece) + piece.trim();
    ends.push(text.length);
    [mark, left] = [left, piece];
  }
  const pieceAt = (place: number) => ends.findIndex((end) => place < end);
  const found = findPrices(text);
  return found.flatMap(({ amount, minus, start, end }, index) => {
    const before = found[index - 1];
    // Screen readers are often given their own copy of a price, right beside the one that is drawn.
    const isCopy = before?.amount === amount && text.slice(before.end, start).trim() === '';
    return isCopy ? [] : [{ amount, minus, from: pieceAt(start), to: pieceAt(end - 1) }];
  });
};
