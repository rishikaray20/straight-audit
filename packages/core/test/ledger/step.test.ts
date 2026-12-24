import { describe, expect, test } from 'vitest';
import type { Control, Observation, PriceRow } from '../../src/index.ts';
import { readStep } from '../../src/index.ts';
import { NOTHING_KNOWN } from '../../src/ledger/carry.ts';
import { type Plan, plansFor } from '../../src/ledger/plans.ts';
import { MOST_CANDIDATES, MOST_CHANGES, reconcile } from '../../src/ledger/reconcile.ts';
import { toEntry } from '../../src/ledger/roles.ts';
import { makeObservation, makeRow, PAGE, rupees } from '../fixtures/index.ts';

type Line = readonly [label: string, amount: number, input?: Partial<PriceRow>];

const seen = (lines: readonly Line[], input: Partial<Omit<Observation, 'rows'>> = {}) =>
  makeObservation(0, 'payment', {
    ...input,
    rows: lines.map(([label, amount, row]) => ({ label, amount: rupees(amount), ...row })),
  });

/** "state changes: what is paid", with one part for each reading. Amounts are in rupees. */
const read = (lines: readonly Line[], input?: Partial<Omit<Observation, 'rows'>>) => {
  const { state, readings } = readStep(seen(lines, input));
  const shown = readings.map(({ rows, remainder, changes }) => {
    const paid = rows.filter(({ sign, amount }) => sign !== 0 && amount !== 0);
    const parts = paid.map(({ label, sign, amount }) => `${label} ${(sign * amount) / 100}`);
    return `${changes}: ${[...parts, ...(remainder === 0 ? [] : [`? ${remainder / 100}`])].join(', ')}`;
  });
  return [state, ...shown];
};

const other = (group: string, input: Partial<PriceRow> = {}): Partial<PriceRow> => ({ group, ...input });

describe('a bill that says what it means', () => {
  test.each<readonly [string, readonly Line[], string]>([
    [
      'items and a fee',
      [
        ['Kurta', 1299],
        ['Platform fee', 29],
        ['Total', 1328],
      ],
      'Kurta 1299, Platform fee 29',
    ],
    [
      'a discount with no minus',
      [
        ['Kurta', 1299],
        ['Coupon', 99],
        ['Total', 1200],
      ],
      'Kurta 1299, Coupon -99',
    ],
    [
      'tax inside',
      [
        ['Kurta', 1299],
        ['GST (included)', 62],
        ['Total', 1299],
      ],
      'Kurta 1299',
    ],
    [
      'tax on top',
      [
        ['Kurta', 1299],
        ['GST', 65],
        ['Total', 1364],
      ],
      'Kurta 1299, GST 65',
    ],
    [
      'rounded up',
      [
        ['Kurta', 1298.7],
        ['Round off', 0.3],
        ['Total', 1299],
      ],
      'Kurta 1298.7, Round off 0.3',
    ],
    [
      'rounded down',
      [
        ['Kurta', 1299.3],
        ['Round off', 0.3],
        ['Total', 1299],
      ],
      'Kurta 1299.3, Round off -0.3',
    ],
    [
      'rounded down with a minus',
      [
        ['Kurta', 1299.3],
        ['Round off', 0.3, { minus: true }],
        ['Total', 1299],
      ],
      'Kurta 1299.3, Round off -0.3',
    ],
    [
      'struck prices and free delivery',
      [
        ['Kurta', 1999, { struck: true }],
        ['Kurta', 1299],
        ['Delivery', 49, { struck: true }],
        ['Delivery', 49, { free: true }],
        ['Total', 1299],
      ],
      'Kurta 1299',
    ],
    [
      'a list price and a discount in place of the goods',
      [
        ['Total MRP', 1999],
        ['Discount on MRP', 700],
        ['Platform fee', 20],
        ['Total amount', 1319],
      ],
      'Total MRP 1999, Discount on MRP -700, Platform fee 20',
    ],
    [
      'goods at the price after a discount that is shown beside them',
      [
        ['Kurta', 1299],
        ['Total MRP', 1999],
        ['Discount on MRP', 700],
        ['Coupon', 100],
        ['Total', 1199],
      ],
      'Kurta 1299, Coupon -100',
    ],
    [
      'the same goods summed up in Hinglish',
      [
        ['Kurta', 1299],
        ['Saman ka kul daam', 1299],
        ['Delivery', 49],
        ['Kul rakam', 1348],
      ],
      'Kurta 1299, Delivery 49',
    ],
    [
      'a sum on the way to the total',
      [
        ['Kurta', 1299],
        ['Total', 1299],
        ['Delivery', 49],
        ['Amount payable', 1348],
      ],
      'Kurta 1299, Delivery 49',
    ],
    [
      'prices for one piece that the subtotal confirms',
      [
        ['Kurta', 1299, { quantity: 2 }],
        ['Subtotal', 2598],
        ['Delivery', 49],
        ['Total', 2647],
      ],
      'Kurta 2598, Delivery 49',
    ],
    [
      'a total with no word for it',
      [
        ['Kurta', 1299],
        ['Coupon', 100],
        ['', 1199, { emphasis: 2 }],
      ],
      'Kurta 1299, Coupon -100',
    ],
  ])('%s', (_, lines, expected) => {
    expect(read(lines)).toEqual(['balanced', `0: ${expected}`]);
  });
});

describe('a bill that needs a second look', () => {
  test.each<readonly [string, readonly Line[], string]>([
    [
      'a coupon code',
      [
        ['Kurta', 1299],
        ['KAPAS10', 129],
        ['Total', 1170],
      ],
      '1: Kurta 1299, KAPAS10 -129',
    ],
    [
      'tax inside, not said',
      [
        ['Kurta', 1299],
        ['GST', 62],
        ['Total', 1299],
      ],
      '1: Kurta 1299',
    ],
    [
      'tax called included, added',
      [
        ['Kurta', 1299],
        ['GST (included)', 62],
        ['Total', 1361],
      ],
      '1: Kurta 1299, GST (included) 62',
    ],
    [
      'a saving that is taken off',
      [
        ['Kurta', 1999],
        ['You save', 700],
        ['Total', 1299],
      ],
      '1: Kurta 1999, You save -700',
    ],
    [
      'a donation nobody ticked',
      [
        ['Kurta', 1299],
        ['Donate to weavers', 10],
        ['Total', 1299],
      ],
      '1: Kurta 1299',
    ],
    [
      'a price for one piece',
      [
        ['Kurta', 1299, { quantity: 2 }],
        ['Total', 2598],
      ],
      '1: Kurta 2598',
    ],
    [
      'an amount with no words',
      [
        ['Kurta', 1299],
        ['', 20],
        ['Total', 1319],
      ],
      '1: Kurta 1299,  20',
    ],
    [
      'a delivery option inside the bill',
      [
        ['Kurta', 1299],
        ['Express delivery', 99, { region: 'option' }],
        ['Total', 1398],
      ],
      '1: Kurta 1299, Express delivery 99',
    ],
    [
      'a large rounding that takes away',
      [
        ['Kurta', 1309],
        ['Round off', 10],
        ['Total', 1299],
      ],
      '1: Kurta 1309, Round off -10',
    ],
    [
      'goods at list price beside a subtotal',
      [
        ['Kurta', 1999],
        ['Stole', 999],
        ['Subtotal', 2100],
        ['Delivery', 49],
        ['Total', 2149],
      ],
      '1: Subtotal 2100, Delivery 49',
    ],
    [
      'a list price before the price',
      [
        ['MRP', 1999],
        ['You save', 700],
        ['Price', 1299],
        ['Delivery', 49],
        ['Total', 1348],
      ],
      '1: Price 1299, Delivery 49',
    ],
    [
      'only a price for one piece',
      [
        ['Qty 2', 1299],
        ['Delivery', 49],
        ['Total', 1348],
      ],
      '1: Qty 2 1299, Delivery 49',
    ],
  ])('%s', (_, lines, expected) => {
    expect(read(lines)).toEqual(['balanced', expected]);
  });

  test('a charge hidden in the rounding is a charge', () => {
    const { readings } = readStep(
      seen([
        ['Kurta', 1290],
        ['Round off', 9],
        ['Total', 1299],
      ]),
    );
    expect(readings[0]?.rows[1]).toMatchObject({ label: 'Round off', role: 'fee', sign: 1 });
  });
});

describe('a subtotal above the goods it sums up', () => {
  test('hides a charge, so the bill does not add up', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Subtotal', 1328],
        ['Total', 1328],
      ]),
    ).toEqual(['remainder', '0: Kurta 1299, ? 29']);
  });
});

describe('two readings', () => {
  test('two charges of one size, one of them not in the total', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Delivery', 49],
        ['Handling fee', 49],
        ['Total', 1348],
      ]),
    ).toEqual(['two-readings', '1: Kurta 1299, Handling fee 49', '1: Kurta 1299, Delivery 49']);
  });
  test('the likelier misreading comes first, whatever the order on the page', () => {
    const [state, first] = read([
      ['Delivery', 49],
      ['Kurta', 1299],
      ['GST', 49],
      ['Total', 1348],
    ]);
    expect([state, first]).toEqual(['two-readings', '1: Delivery 49, Kurta 1299']);
  });
  test('two rows that say and cost the same are one reading', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Delivery', 49],
        ['Shipping', 49],
        ['Total', 1348],
      ]),
    ).toEqual(['balanced', '1: Kurta 1299, Shipping 49']);
  });
  test('a bill that adds up as it stands is never put in doubt', () => {
    expect(
      read([
        ['Kurta', 500],
        ['Coupon', 100],
        ['You save', 100],
        ['Total', 400],
      ])[0],
    ).toBe('balanced');
  });
});

describe('a bill that does not add up', () => {
  test('keeps the first reading and shows what is left over', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Delivery', 49],
        ['Total', 1377],
      ]),
    ).toEqual(['remainder', '0: Kurta 1299, Delivery 49, ? 29']);
  });
  test('rounds the way that leaves whole rupees, so the rest is a clean number', () => {
    const lines: Line[] = [
      ['Kurta', 1299.4],
      ['Round off', 0.4],
      ['Total', 1328],
    ];
    expect(read(lines)).toEqual(['remainder', '0: Kurta 1299.4, Round off -0.4, ? 29']);
  });
  test('a total on its own explains nothing', () => {
    expect(read([['Total', 1299]])).toEqual(['remainder', '0: ? 1299']);
    expect(
      read([
        ['Delivery', 49],
        ['Total', 1348],
      ]),
    ).toEqual(['remainder', '0: Delivery 49, ? 1299']);
  });
  test('a page with no total has no reading, even with a subtotal', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Subtotal', 1299],
      ]),
    ).toEqual(['no-total']);
    expect(read([])).toEqual(['no-total']);
    expect(read([['Kurta', 1299, { emphasis: 2, region: 'cart-line' }]])).toEqual(['no-total']);
  });
  test('amounts too large to be real are left out, so sums stay exact', () => {
    expect(
      read([
        ['Kurta', 1299],
        ['Fee', 80_000_000_000_000],
        ['Total', 1299],
      ]),
    ).toEqual(['balanced', '0: Kurta 1299']);
    expect(
      read([
        ['Kurta', 1299],
        ['Total', 80_000_000_000_000],
      ]),
    ).toEqual(['no-total']);
    expect(
      read([
        ['Kurta', 1299, { quantity: 9_000_000 }],
        ['Total', 1299],
      ]),
    ).toEqual(['balanced', '0: Kurta 1299']);
  });
});

describe('several bills on one page', () => {
  test('"Amount payable" is the total and "Bag total" is a sum on the way there, wherever they stand', () => {
    const lines: Line[] = [
      ['Amount payable', 1348],
      ['Kurta', 1299],
      ['Bag total', 1299],
      ['Delivery', 49],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 1299, Delivery 49']);
  });
  const main: Line[] = [
    ['Kurta', 1299],
    ['Platform fee', 29],
    ['Total', 1328],
  ];
  const small: Line[] = [
    ['Kurta', 1299],
    ['Stole', 499],
    ['Mask', 99],
    ['Total', 1897],
  ].map(([label, amount]) => [
    String(label),
    Number(amount),
    other('small', { rect: { x: 0, y: 900 + Number(amount), w: 100, h: 20 } }),
  ]);
  const button = (kind: Control['kind'], y: number): Control => ({
    id: 'o1.c1',
    text: 'Pay',
    kind,
    group: 'pay',
    rect: { x: 18, y, w: 276, h: 46 },
    fontPx: 16,
    contrast: 7,
    inView: true,
    origin: PAGE,
  });
  const readMain = ['balanced', '0: Kurta 1299, Platform fee 29'];

  test('are never added together, and the longest is used when nothing else decides', () => {
    expect(read([...main, ...small])).toEqual(['balanced', '0: Mask 99, Stole 499, Kurta 1299']);
  });
  test('the one beside the pay button is used', () => {
    expect(read([...main, ...small], { controls: [button('pay', 300), button('next', 3000)] })).toEqual(readMain);
    expect(read([...main, ...small], { controls: [button('next', 300)] })).toEqual(readMain);
  });
  test('one that is only suggested gives way to the bag', () => {
    const suggested = small.map(([label, amount, row]): Line => [label, amount, { ...row, region: 'other' }]);
    expect(read([...main, ...suggested])).toEqual(readMain);
  });
  test('one that is only suggested is not read in place of a summary with no total', () => {
    const suggested = small.map(([label, amount, row]): Line => [label, amount, { ...row, region: 'other' }]);
    expect(read([['Subtotal', 1299], ['Delivery', 49], ...suggested])).toEqual(['no-total']);
    expect(read(suggested)[0]).toBe('balanced');
  });
  test('a bar with only a total gives way to a bill with rows', () => {
    const bar: Line = ['Amount payable', 1328, other('bar')];
    expect(read([...main, bar], { controls: [button('pay', 1000)] })).toEqual(readMain);
  });
});

describe('a bag listed beside its summary', () => {
  test('is the longest list when the page repeats part of it elsewhere', () => {
    const lines: Line[] = [
      ['Kurta', 1299, other('bag', { region: 'cart-line' })],
      ['Stole', 500, other('bag', { region: 'cart-line' })],
      ['Kurta', 1299, other('peek', { region: 'cart-line' })],
      ['Delivery', 49],
      ['Total', 1848],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 1299, Stole 500, Delivery 49']);
  });
  const line = { region: 'cart-line', group: 'lines' } as const;
  test('names the goods the summary only sums up', () => {
    const lines: Line[] = [
      ['Kurta', 1299, line],
      ['Cover', 99, line],
      ['Subtotal', 1398],
      ['Fee', 29],
      ['Total', 1427],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 1299, Cover 99, Fee 29']);
  });
  test('names them by the piece too', () => {
    const lines: Line[] = [
      ['Kurta', 1299, { ...line, quantity: 2 }],
      ['Subtotal', 2598],
      ['Total', 2598],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 2598']);
  });
  test('knows when a discount is already inside the prices of the lines', () => {
    const lines: Line[] = [
      ['Kurta', 1299, line],
      ['Total MRP', 1999],
      ['Discount on MRP', 700],
      ['Coupon', 100],
      ['Total', 1199],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 1299, Coupon -100']);
  });
  test('stands in for goods that the summary leaves out', () => {
    const lines: Line[] = [
      ['Kurta', 1299, line],
      ['Delivery', 49],
      ['Total', 1348],
    ];
    expect(read(lines)).toEqual(['balanced', '0: Kurta 1299, Delivery 49']);
  });
  test('may cost less than its lines say, or some number of them, but never a little more', () => {
    const at = (subtotal: number) =>
      read([
        ['Kurta', 1299, line],
        ['Subtotal', subtotal],
        ['Total', subtotal],
      ]);
    expect(at(1200)).toEqual(['balanced', '0: Subtotal 1200']);
    expect(at(2598)).toEqual(['balanced', '0: Subtotal 2598']);
    expect(at(1328)).toEqual(['remainder', '0: Kurta 1299, ? 29']);
  });
  test('shows the smaller rest when a discount may or may not be inside the lines', () => {
    const lines: Line[] = [
      ['Kurta', 1299, line],
      ['Total MRP', 2028],
      ['Discount', 700],
      ['Total', 1328],
    ];
    expect(read(lines)).toEqual(['remainder', '0: Kurta 1299, ? 29']);
  });
});

describe('the bound on the work', () => {
  const choose = (from: number, some: number): number => (some === 0 ? 1 : (choose(from - 1, some - 1) * from) / some);
  /** Every way to change up to `most` of the candidates, with two alternatives each, one look for each step. */
  const looksFor = (most: number) =>
    Array.from({ length: most + 1 }, (_, some) => choose(MOST_CANDIDATES, some) * 2 ** some).reduce((a, b) => a + b, 0);
  const bound = Array.from({ length: MOST_CHANGES + 1 }, (_, most) => looksFor(most)).reduce((a, b) => a + b, 0);
  const never = (1 + 2 ** 33) as PriceRow['amount'];

  test('one layout of forty rows is searched in at most 3,728 looks', () => {
    const rows = Array.from({ length: 40 }, (_, index) =>
      makeRow(`o1.r${index + 1}`, index, { label: `Code ${'abcdefgh'[index % 8]}`, amount: rupees(1 + index) }),
    );
    const plan: Plan = { cost: 0, entries: rows.map(toEntry), listed: [] };
    const { looks, isMet } = reconcile([plan], never);
    expect(bound).toBe(3728);
    expect(isMet).toBe(false);
    expect(looks).toBe(bound);
  });
  test('a long bill that can be read in hundreds of ways is still read soon', () => {
    const codes = Array.from({ length: 398 }, (): Line => ['Code', 1]);
    const started = performance.now();
    const pages = Array.from({ length: 10 }, () => readStep(seen([...codes, ['Total', 392]])));
    // About a tenth of this on a quiet machine. Describing every line for every reading took ten times as long.
    expect(performance.now() - started).toBeLessThan(3000);
    expect(pages[0]).toMatchObject({ state: 'balanced', readings: [{ changes: 3 }] });
  });
  test('the whole of a hostile page stays below 32,000 looks', () => {
    const labels = ['Round off', 'Subtotal', 'Code', 'Coupon', 'MRP', 'Qty 2', 'Total', ''];
    const rows = Array.from({ length: 200 }, (_, index) =>
      makeRow(`o1.r${index + 1}`, index, {
        label: labels[index % labels.length] ?? '',
        amount: rupees(0.5 + (index % 90)),
        quantity: 2,
      }),
    );
    const lines = Array.from({ length: 20 }, (_, group) =>
      Array.from({ length: 4 }, (_, index) =>
        makeRow(`o1.r${300 + group * 4 + index}`, index, { label: 'Kurta', amount: rupees(7 + group), quantity: 3 }),
      ),
    );
    const total = makeRow('o1.r999', 999, { label: 'Total', amount: never });
    const pages = [
      rows,
      rows.filter(({ label }) => label !== 'Code'),
      rows.filter(({ label }) => !/Code|Sub|MRP/.test(label)),
    ];
    for (const page of pages) {
      const { looks, isMet } = reconcile(plansFor({ total, rows: page, lines }, NOTHING_KNOWN), never);
      expect(isMet).toBe(false);
      expect(looks).toBeLessThan(32_000);
    }
  });
});
