import { expect, test } from 'vitest';
import { type Evidence, evidenceOf, type Measure, remeasure } from '../../src/index.ts';
import { PAGE, rupees } from '../fixtures/index.ts';
import {
  bagLine,
  component,
  control,
  field,
  KURTA,
  notice,
  offer,
  planOf,
  purchaseWith,
  reading,
  total,
  withLedger,
} from './helpers.ts';

const rows = [bagLine, { label: 'Coupon', amount: rupees(100), minus: true }, total(1249)];
const cart = {
  rows,
  items: [{ id: 'o2.i1', title: KURTA, quantity: 3, line: rupees(3897), origin: PAGE }],
  controls: [
    control('o2.c1', 'accept', 'Yes', { rect: { x: 0, y: 0, w: 200, h: 50 }, fontPx: 16, amount: rupees(99) }),
    control('o2.c2', 'decline', 'No', { rect: { x: 30, y: 40, w: 60, h: 20 }, fontPx: 11, contrast: 2.34567 }),
  ],
  notices: [
    { ...notice('o2.n1', 'fee-notice', 'Fee of \u20b920'), amount: rupees(20) },
    notice('o2.n2', 'fee-notice', 'Fees apply'),
  ],
};
const evidence: Evidence = {
  ...withLedger(
    purchaseWith(
      { product: { offer }, cart },
      {
        timerReadings: [
          reading('t1', 'first-visit', { left: 600 }),
          reading('t2', 'reload', { after: 90, left: 600 }),
          reading('t3', 'past-zero', { left: null }),
        ],
      },
    ),
    [['item'], ['item', 'discount', 'total'], ['item', 'total'], ['item', 'total']],
    [component(KURTA, 'item', 'o1.r1', 1299)],
  ),
  cancel: planOf('cancel', [
    { fields: [field('o1.f1', 'phone', 'Phone'), field('o1.f2', 'other', 'Reason', false)] },
    {},
    {},
    {},
  ]),
};
const work = (how: Measure['how'], ...from: string[]) => remeasure({ how, from }, evidence);

test.each<[number, Measure['how'], string[]]>([
  [129_900, 'amount', ['o2.r1']],
  [129_900, 'amount', ['o1']],
  [129_900, 'amount', ['o2.i1']],
  [9_900, 'amount', ['o2.c1']],
  [2_000, 'amount', ['o2.n1']],
  [119_900, 'sum', ['o2.r1', 'o2.r2']],
  [-5_000, 'difference', ['o2.r3', 'o2.r1']],
  [5_000, 'difference', ['o2.r3', 'o2.r1', 'o2.r2']],
  [2, 'count', ['o1', 'o2', 'o2']],
  [3, 'steps', ['cancel:o1', 'cancel:o2', 'cancel:o3']],
  [3, 'steps', ['cancel:o1', 'cancel:o2', 'cancel:o3', 'cancel:o4']],
  [1, 'fields', ['cancel:o1', 'cancel:o2']],
  [88, 'area-ratio', ['o2.c2', 'o2.c1']],
  [31, 'font-ratio', ['o2.c2', 'o2.c1']],
  [2.35, 'contrast', ['o2.c2']],
  [47, 'distance', ['o2.c2', 'o2.c1']],
  [90_000, 'deadline-shift', ['t1', 't2']],
  [600_000, 'remaining', ['t2']],
  [5_000, 'remainder', ['o2']],
])('%s is the %s of %s', (value, how, from) => {
  expect(work(how, ...from)).toBe(value);
});

test('two equal sizes differ by zero, never by minus zero', () => {
  expect(Object.is(work('area-ratio', 'o2.c1', 'o2.c1'), 0)).toBe(true);
  const nearly = { x: 0, y: 0, w: 200, h: 50.0001 };
  const evidenceNear = evidenceOf({
    purchase: purchaseWith({
      cart: { controls: [cart.controls[0], { ...cart.controls[1], rect: nearly }] as typeof cart.controls },
    }),
    answers: [],
  });
  expect(Object.is(remeasure({ how: 'area-ratio', from: ['o2.c2', 'o2.c1'] }, evidenceNear), 0)).toBe(true);
});

test.each<[Measure['how'], string[]]>([
  ['amount', ['o9.r1']],
  ['amount', ['o2.n2']],
  ['amount', ['o2']],
  ['amount', ['o2.d1']],
  ['amount', []],
  ['sum', ['o2.r1', 'o9.r1']],
  ['difference', ['o9.r1', 'o2.r1']],
  ['difference', []],
  ['area-ratio', ['o2.c1', 'o9.c1']],
  ['contrast', []],
  ['deadline-shift', ['t1']],
  ['deadline-shift', []],
  ['remaining', ['t3']],
  ['remaining', []],
  ['remainder', ['cancel:o1']],
  ['remainder', []],
])('%s of %s is not a number, so it matches nothing', (how, from) => {
  expect(work(how, ...from)).toBeNaN();
});
