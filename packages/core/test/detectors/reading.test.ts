import { describe, expect, test } from 'vitest';
import { compareDeadlines, deadlineShift, tolerance } from '../../src/detectors/reading/deadlines.ts';
import { compareNames, mentions, nameOf, variantsDiffer } from '../../src/detectors/reading/names.ts';
import { listOf, observationAt, partAt, readingAt } from '../../src/detectors/reading/places.ts';
import { evidenceOf } from '../../src/index.ts';
import { planOf, purchaseWith, reading } from './helpers.ts';

describe('names', () => {
  test.each([
    ['same', 'Block print kurta', 'Block print kurta - M'],
    ['same', 'Block print kurta', 'Block print kurta, madder red'],
    ['same', 'Blockprint kurta', 'Block print kurta (38)'],
    ['same', 'Women\u2019s cotton kurta', 'Cotton kurta for women'],
    ['same', 'सूती कुर्ता', 'सूती कुर्ता - L'],
    ['same', 'Kurta', 'XL'],
    ['close', 'Indigo block print kurta', 'Madder block print kurta'],
    ['different', 'Block print kurta', 'Block print dupatta'],
    ['different', 'Tea towel', 'Steamer set'],
    ['different', 'सूती कुर्ता', 'सूती साड़ी'],
  ])('%s: %s / %s', (likeness, left, right) => {
    const names = [nameOf(left), nameOf(right)] as const;
    expect([compareNames(...names), compareNames(names[1], names[0])]).toEqual([likeness, likeness]);
  });
  test('a box mentions a thing when it has all its words', () => {
    expect(mentions(nameOf('Yes, add the fabric care cover'), nameOf('Fabric care cover'))).toBe(true);
    expect(mentions(nameOf('Yes, add the cover'), nameOf('Fabric care cover'))).toBe(false);
    expect(mentions(nameOf('Yes'), nameOf(''))).toBe(false);
  });
  test.each([
    [true, 'M', 'L'],
    [true, '38', '40'],
    [true, 'Indigo / M', 'Rust / M'],
    [true, 'Ochre, 3 to 4 years', 'Ochre, 4 to 5 years'],
    [true, '5.2 m', '5.5 m'],
    [true, 'Ochre, Queen', 'Ochre, King'],
    [true, 'Pack of 2', 'Pack of 4'],
    [false, '3 to 4 years', '3-4 years'],
    [false, 'Ochre, M', 'Hand made, Jodhpur'],
    [false, 'M', 'M, chest 38'],
    [false, 'UK 8', 'EU 42'],
    [false, 'Grey, M', 'Gray, M'],
    [false, 'M', 'Size: Medium'],
    [false, 'M', '38'],
    [false, 'M', 'Madder red'],
    [false, 'Madder red', 'Red'],
    [false, undefined, 'L'],
  ])('variants differ is %s for %s and %s', (differ, left, right) => {
    const titled = (variant: string | undefined) => ({ title: 'Kurta', name: nameOf('Kurta'), variant });
    expect(variantsDiffer(titled(left), titled(right))).toBe(differ);
    expect(variantsDiffer(titled(right), titled(left))).toBe(differ);
  });
});

describe('deadlines', () => {
  const at = (after: number, left: number | null, shift = 0, text = 'Ends in 10:00') =>
    reading('t1', 'first-visit', { after, left, shift, text });
  test.each([
    ['held', 'the same end', at(0, 600), at(60, 540)],
    ['held', 'a browser countdown under a moved clock', at(0, 600), at(2, 300, 298)],
    ['held', 'a server countdown under a moved clock', at(0, 600), at(60, 540, 300)],
    ['moved', 'a new start', at(0, 600), at(60, 600)],
    ['moved', 'an end that came nearer', at(0, 600), at(10, 200)],
    ['cannot-tell', 'two looks in the same moment', at(0, 600), at(1, 599)],
    ['cannot-tell', 'only the browser clock was moved, and nothing changed', at(0, 600), at(2, 600, 300)],
    ['cannot-tell', 'a countdown that is gone', at(0, 600), at(60, null)],
    ['cannot-tell', 'a countdown that is over', at(0, 600), at(700, 0)],
    ['cannot-tell', 'another sale after the end of this one', at(0, 600), at(9000, 3000)],
  ] as const)('%s: %s', (outcome, _name, first, second) => {
    expect(compareDeadlines(first, second)).toBe(outcome);
  });
  test('the shift is by the clock that is kinder to the page', () => {
    expect(deadlineShift(at(0, 600), at(60, 600, 300))).toBe(60_000);
    expect(deadlineShift(at(0, 600), at(60, 240, 300))).toBe(0);
  });
  test.each([
    ['Ends in 09:59', 599, 6_000],
    ['40s left', 40, 6_000],
    ['12 minutes left', 720, 65_000],
    ['Ends in 2 hours', 7200, 3_605_000],
    ['Sale ends in 3 days', 259_200, 86_405_000],
    ['3 din baaki', 259_200, 86_405_000],
    ['Hurry', 7200, 3_605_000],
    ['Hurry', 7201, 6_000],
    ['Hurry', null, 6_000],
  ])('%s with %s s left may be %s ms out', (text, left, allowed) => {
    expect(tolerance(at(0, left, 0, text), at(0, left, 0, text))).toBe(allowed);
  });
});

describe('references', () => {
  const evidence = evidenceOf({
    purchase: purchaseWith(),
    cancel: planOf('cancel', [{ stage: 'cancel' }]),
    answers: [],
  });
  test('lead to one thing in one journey, or to nothing', () => {
    expect(observationAt(evidence, 'o2')?.stage).toBe('cart');
    expect(observationAt(evidence, 'cancel:o1')?.stage).toBe('cancel');
    expect(partAt(evidence, 'rows', 'o2.r2')?.label).toBe('Total');
    for (const ref of ['o9', 'subscribe:o1', 'nonsense', '']) expect(observationAt(evidence, ref)).toBeUndefined();
    expect(partAt(evidence, 'rows', 'o2.r9')).toBeUndefined();
    expect(partAt(evidence, 'rows', 'o9.r1')).toBeUndefined();
    expect(readingAt(evidence, 't1')).toBeUndefined();
  });
  test('name the list they point into', () => {
    expect(['o1.r1', 'cancel:o1.c2', 'o1', 't1', 'o1.z1'].map(listOf)).toEqual(['rows', 'controls', null, null, null]);
  });
});
