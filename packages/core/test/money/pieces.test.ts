import { expect, test } from 'vitest';
import { findPiecePrices } from '../../src/index.ts';

type Expected = readonly (readonly [amount: number, from: number, to: number])[];

const CASES: readonly (readonly [readonly string[], Expected])[] = [
  [['\u20b9', '1,299'], [[129_900, 0, 1]]],
  [['\u20b9', '1,299', '.', '50'], [[129_950, 0, 3]]],
  [['\u20b9', '1,299', '.50'], [[129_950, 0, 2]]],
  [['\u20b9', '1,299', '50'], [[129_950, 0, 2]]],
  [['\u20b9', '1,299.', '00'], [[129_900, 0, 2]]],
  [['Rs.', '1299', '/-'], [[129_900, 0, 2]]],
  [['Kurta', 'Rs. 1299'], [[129_900, 1, 1]]],
  [['\u20b9 1.2', 'lakh'], [[12_000_000, 0, 1]]],
  // Numbers beside a price are not part of it.
  [['\u20b91,299', '50% off'], [[129_900, 0, 0]]],
  [['\u20b91,299', '42'], [[129_900, 0, 0]]],
  [['\u20b91,299.', '2 items'], [[129_900, 0, 0]]],
  [['2', '\u20b9', '1,299'], [[129_900, 1, 2]]],
  // A screen reader's copy beside the drawn price is the same price. Two different prices are two.
  [['\u20b91,299.00', '\u20b9', '1,299', '.', '00'], [[129_900, 0, 0]]],
  [
    ['MRP', '\u20b91,999', '\u20b91,299'],
    [
      [199_900, 1, 1],
      [129_900, 2, 2],
    ],
  ],
  [
    ['\u20b9500', 'and', '\u20b9500'],
    [
      [50_000, 0, 0],
      [50_000, 2, 2],
    ],
  ],
  [['no', 'price', '560001'], []],
  [[], []],
];

test.each(CASES)('%j', (pieces, expected) => {
  expect(findPiecePrices(pieces).map(({ amount, from, to }) => [amount, from, to])).toEqual(expected);
});

test('a minus in its own element belongs to the price after it, unless it joins two prices', () => {
  const signs = (pieces: readonly string[]) => findPiecePrices(pieces).map(({ minus }) => minus);
  expect(signs(['Discount', '-', '\u20b9', '100'])).toEqual([true]);
  expect(signs(['\u20b9999', '-', '\u20b91,299'])).toEqual([false, false]);
  expect(signs(['-\u20b9', '100'])).toEqual([true]);
});
