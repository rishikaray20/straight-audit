import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { AMOUNT_LIMIT, findPrices, formatRupees, type Paise, parsePrice } from '../../src/index.ts';

/** Amounts are in paise, so nothing in this table is a fraction. */
const PRICES: readonly (readonly [string, number])[] = [
  ['\u20b91,29,900', 12_990_000],
  ['Rs. 1299/-', 129_900],
  ['INR 1299.00', 129_900],
  ['\u20b9 1.2 lakh', 12_000_000],
  ['1.2 lakh', 12_000_000],
  ['\u20b91299', 129_900],
  ['\u20b9 1,299', 129_900],
  ['\u20b9\u00a01,299', 129_900],
  ['\u20b9\u202f1,299', 129_900],
  ['\u200e\u20b9\u200b1,299\u200f', 129_900],
  ['\n  \u20b9\n    1,299.00\n', 129_900],
  ['\u20b9129,900', 12_990_000],
  ['\u20b91,299.5', 129_950],
  ['\u20b91,299.05', 129_905],
  ['\u20b91299.500', 129_950],
  ['\u20b90', 0],
  ['\u20b90.50', 50],
  ['Rs 1299', 129_900],
  ['Rs.1299', 129_900],
  ['RS. 1,299 /-', 129_900],
  ['Rs.: 1,299', 129_900],
  ['rs 1299 only', 129_900],
  ['1299/-', 129_900],
  ['1,299 /-', 129_900],
  ['1299/=', 129_900],
  ['INR1299', 129_900],
  ['1299 INR', 129_900],
  ['1,299 rupees', 129_900],
  ['1299 \u20b9', 129_900],
  ['\u20a81299', 129_900],
  ['Re. 1/-', 100],
  ['Re 1', 100],
  ['\u20b91.25 lakhs', 12_500_000],
  ['\u20b91.2 lac', 12_000_000],
  ['\u20b91.2L', 12_000_000],
  ['Rs 1.234567 lakh', 12_345_670],
  ['\u20b92 crore', 2_000_000_000],
  ['\u20b91.5 cr', 1_500_000_000],
  ['\u20b91.5k', 150_000],
  ['\u20b95 thousand', 500_000],
  ['5 hazaar rupaye', 500_000],
  ['\u20b9\u0967,\u0968\u096f\u096f', 129_900],
  ['रु. 1,299', 129_900],
  ['१,२९९ रुपये', 129_900],
  ['\u20b9१.२ लाख', 12_000_000],
  ['\u20b91 करोड़', 1_000_000_000],
  ['\u20b91 करो\u095c', 1_000_000_000],
  ['\u20b91 हज़ार', 100_000],
  ['\u20b9\u09e7,\u09e8\u09ef\u09ef', 129_900],
  ['Pay \u20b91,299.', 129_900],
  ['MRP\u20b91,299', 129_900],
  ['Save \u20b9200 today', 20_000],
  ['Qty 2 Rs. 500', 50_000],
  ['2 x \u20b9500', 50_000],
  ['\u20b91,299, 2 left', 129_900],
  ['\u20b91,299 50% off', 129_900],
  ['\u20b91,299L', 129_900],
  ['দাম \u20b9১,২৯৯', 129_900],
  ['\u20b9499 per 2 L', 49_900],
  ['-\u20b9100', 10_000],
  ['\u20b9-100', 10_000],
  ['\u221250 rupees', 5_000],
];

const NOT_PRICES: readonly string[] = [
  '',
  'Free',
  '\u20b9',
  'Rs.',
  '\u20b9 --',
  '\u20b9NaN',
  '9876543210',
  '+91 98765 43210',
  '1800-123-4567',
  '560001',
  'Pincode 560001',
  'Deliver to 400 001',
  '23/12/2026',
  '23-12-2026',
  '2026-12-23',
  '23 Dec 2026',
  '10:30',
  'Qty: 2',
  'x2',
  '2 items',
  'Pack of 3',
  '500 g',
  '1.2 L',
  'Size 42',
  'save 40%',
  '40% off',
  '\u20b940%',
  'Rs 40 % off',
  'Flat 500 off',
  'offers 50',
  '24 hrs 30',
  'Pairs 2',
  '1299',
  '1,299.00',
  '4.5 (1,234 ratings)',
  '1.2 lakh sold',
  '1.2 lakh customers',
  'Order #12345',
  'OTP 123456',
  'Re 12',
  'Re: 10 items',
  // Groups that could be read two ways, and fractions of a paisa.
  '\u20b912,34',
  '\u20b91,2999',
  '\u20b91,29,90',
  '\u20b91.299.00',
  '\u20b91299.505',
  '\u20b91.23456789 lakh',
  // More than anything in a shop costs.
  '\u20b999999999999',
  '\u20b99,99,99,99,99,99,99,999',
  '\u20b91001 crore crore',
];

describe('one price', () => {
  test.each(PRICES)('%j is %i paise', (text, amount) => {
    expect(parsePrice(text)).toBe(amount);
  });
  test.each(NOT_PRICES)('%j is not a price', (text) => {
    expect(parsePrice(text)).toBeNull();
  });
  test('the first price in a text is the one returned', () => {
    expect(parsePrice('MRP \u20b91,999 \u20b91,299 (35% off)')).toBe(199_900);
  });
  test('every amount that can be shown is read back to the paisa', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: AMOUNT_LIMIT }), (amount) => {
        expect(parsePrice(formatRupees(amount as Paise))).toBe(amount);
        expect(parsePrice(`Rs. ${amount}/-`)).toBe(amount * 100 <= AMOUNT_LIMIT ? amount * 100 : null);
      }),
      { numRuns: 2000 },
    );
  });
  test('lakh moves the point through the digits and never through a fraction', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 9_999_999 }), (whole, part) => {
        const digits = String(part).padStart(7, '0');
        expect(parsePrice(`\u20b9${whole}.${digits} lakh`)).toBe(whole * 10_000_000 + part);
      }),
      { numRuns: 2000 },
    );
  });
});

describe('prices in a run of text', () => {
  const amounts = (text: string) => findPrices(text).map(({ amount, minus }) => (minus ? -amount : Number(amount)));

  test('each one is found with its place', () => {
    const text = 'MRP Rs. 1,999/- now \u20b91,299 (you save 700 rupees)';
    expect(findPrices(text).map(({ start, end }) => text.slice(start, end))).toEqual([
      'Rs. 1,999/-',
      '\u20b91,299',
      '700 rupees',
    ]);
  });
  test.each([
    ['-\u20b9100', [-10_000]],
    ['- \u20b9100', [-10_000]],
    ['\u2212 \u20b9100', [-10_000]],
    ['\u20b9-100', [-10_000]],
    ['Discount -\u20b9100', [-10_000]],
    ['Discount: - \u20b9100', [-10_000]],
    ['Discount - \u20b9100', [10_000]],
    ['Delivery \u2013 \u20b949', [4_900]],
    ['\u20b9999 - \u20b91,299', [99_900, 129_900]],
    ['\u20b9999-\u20b91,299', [99_900, 129_900]],
    ['Rs. 999/- Rs. 1,299/-', [99_900, 129_900]],
    ['\u20b91,299\u20b91,499', [129_900, 149_900]],
    ['1299 \u20b9 -500 \u20b9', [129_900, -50_000]],
  ])('%j has a minus only where money is taken off', (text, expected) => {
    expect(amounts(text)).toEqual(expected);
  });
  test('a very long hostile text is read in one pass', () => {
    const size = 100_000;
    const texts = [
      `\u20b9${' '.repeat(size)}`,
      '9'.repeat(size),
      `\u20b91${',22'.repeat(size)}`,
      '\u20b9 - '.repeat(size),
    ];
    expect(texts.map((text) => findPrices(text).length)).toEqual([0, 0, 0, 0]);
    expect(findPrices('\u20b91 2/- '.repeat(size))).toHaveLength(2 * size);
  });
});

describe('amounts written out', () => {
  test('groups digits the Indian way and hides paise when there are none', () => {
    const shown = [0, 5, 100, 99_900, 129_900, 12_990_000, 1_234_567_890, -12_850];
    expect(shown.map((amount) => formatRupees(amount as Paise))).toEqual([
      '\u20b90',
      '\u20b90.05',
      '\u20b91',
      '\u20b9999',
      '\u20b91,299',
      '\u20b91,29,900',
      '\u20b91,23,45,678.90',
      '-\u20b9128.50',
    ]);
  });
});
