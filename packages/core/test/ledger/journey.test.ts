import { describe, expect, test } from 'vitest';
import type { Component, Control, Notice, Observation, PriceRow, ShopperAction } from '../../src/index.ts';
import { readLedger } from '../../src/index.ts';
import { demoJourney, makeJourney, makeObservation, PAGE, rupees } from '../fixtures/index.ts';

type Line = readonly [label: string, amount: number, input?: Partial<PriceRow>];
type Input = Partial<Omit<Observation, 'rows' | 'actions' | 'controls' | 'notices'>> & {
  readonly actions?: readonly (Partial<ShopperAction> & { readonly text?: string })[];
  readonly controls?: readonly Partial<Control>[];
  readonly notices?: readonly Partial<Notice>[];
};
type Step = readonly [Observation['stage'], readonly Line[], Input?];

const box = { x: 0, y: 0, w: 100, h: 40 };
const journeyOf = (...steps: readonly Step[]) =>
  makeJourney(
    steps.map(([stage, lines, { actions = [], controls = [], notices = [], ...input } = {}], seq) => {
      const id = (letter: string, index: number) => `o${seq + 1}.${letter}${index + 1}`;
      return makeObservation(seq, stage, {
        ...input,
        rows: lines.map(([label, amount, row]) => ({ label, amount: rupees(amount), ...row })),
        actions: actions.map(({ text = '', ...action }, index) => ({
          id: id('a', index),
          at: '2026-12-23T10:00:00.000Z',
          did: 'click',
          target: { role: 'button', name: '', text, css: '' },
          ...action,
        })),
        controls: controls.map((control, index) => ({
          id: id('c', index),
          text: '',
          kind: 'other',
          group: 'form',
          rect: box,
          fontPx: 14,
          contrast: 7,
          inView: true,
          origin: PAGE,
          ...control,
        })),
        notices: notices.map((notice, index) => ({
          id: id('n', index),
          kind: 'fee-notice',
          text: '',
          origin: PAGE,
          ...notice,
        })),
      });
    }),
  );

const KURTA: Line = ['Block print kurta', 1299];
const product = (extra: readonly Line[] = [], input: Input = {}): Step => [
  'product',
  [[KURTA[0], KURTA[1], { region: 'product' }], ...extra],
  { offer: { title: 'Block print kurta', price: rupees(1299), inStock: true }, ...input },
];
const bill = (stage: Observation['stage'], lines: readonly Line[], input?: Input): Step => {
  const total = lines.reduce((sum, [, amount, row]) => sum + (row?.struck || row?.minus ? 0 : amount), 0);
  return [stage, [...lines, ['Total', total]], input];
};
const find = (components: readonly Component[], label: string) => components.filter((one) => one.label === label);
const only = (steps: readonly Step[], label: string): Component => {
  const [first, ...rest] = find(readLedger(journeyOf(...steps)).components, label);
  if (!first || rest.length > 0) throw new Error(`expected one ${label}, found ${first ? rest.length + 1 : 0}`);
  return first;
};
const states = (...steps: readonly Step[]) =>
  readLedger(journeyOf(...steps)).steps.map(({ state, readings }) => `${state} ${(readings[0]?.remainder ?? 0) / 100}`);

test('the journey in the design is accounted for to the rupee', () => {
  const { steps, components, first, last } = readLedger(demoJourney());
  expect(steps.map(({ state }) => state)).toEqual(['no-total', 'balanced', 'balanced', 'balanced']);
  expect([first, last]).toEqual([129_900, 142_700]);
  expect(components.map(({ label, firstStep, lastStep }) => [label, firstStep, lastStep])).toEqual([
    ['Block print kurta', 'o2', 'o4'],
    ['Fabric care cover', 'o2', 'o4'],
    ['Platform fee', 'o4', 'o4'],
  ]);
  expect(components.map(({ chosen, advertised, shownBefore }) => [chosen, advertised, shownBefore])).toEqual([
    [true, true, 'amount'],
    [false, false, 'no'],
    [false, false, 'no'],
  ]);
});

describe('a page that shows only a total', () => {
  test('is not explained by an offer whose price no row of its page shows', () => {
    const unseen = product([], { offer: { title: 'Block print kurta', price: rupees(1499), inStock: true } });
    expect(states(unseen, ['payment', [['Total', 1499]]])).toEqual(['no-total 0', 'remainder 1499']);
  });
  const cart = bill('cart', [KURTA, ['Platform fee', 29]]);
  test('is compared with what the bag listed', () => {
    expect(states(product(), cart, ['address', [['Total', 1328]]])).toEqual(['no-total 0', 'balanced 0', 'balanced 0']);
    expect(states(product(), cart, ['payment', [['Total', 1377]]]).at(-1)).toBe('remainder 49');
  });
  test('names what it stands for with the rows of the step that showed them', () => {
    const { steps, components } = readLedger(journeyOf(product(), cart, ['payment', [['Total', 1377]]]));
    expect(steps[2]?.readings[0]?.rows.map(({ row }) => row)).toEqual(['o2.r1', 'o2.r2', 'o3.r1']);
    expect(components.map(({ lastStep }) => lastStep)).toEqual(['o3', 'o3']);
  });
  test('is compared with the product page when there was no bag', () => {
    expect(states(product(), ['payment', [['Total', 1299]]]).at(-1)).toBe('balanced 0');
    expect(states(product(), ['payment', [['Total', 1348]]]).at(-1)).toBe('remainder 49');
    const long = 'Kurta '.repeat(49).trim();
    const offer = { title: long, price: rupees(1299), inStock: true };
    const { steps } = readLedger(journeyOf(['product', [KURTA], { offer }], ['payment', [['Total', 1299]]]));
    expect(steps[1]?.readings[0]?.rows[0]?.label).toHaveLength(200);
  });
  test('may leave out something the shopper took back, but not a discount that was lost', () => {
    const withCover = bill('cart', [KURTA, ['Cover', 99]]);
    expect(states(product(), withCover, ['payment', [['Total', 1299]]]).at(-1)).toBe('balanced 0');
    const withCoupon: Step = ['cart', [KURTA, ['Coupon', 100], ['Total', 1199]]];
    expect(states(product(), withCoupon, ['payment', [['Total', 1299]]]).at(-1)).toBe('remainder 100');
  });
  test('counts a second product looked at after the bag', () => {
    const stole: Step = [
      'product',
      [['Stole', 499, { region: 'product' }]],
      { offer: { title: 'Stole', price: rupees(499), inStock: true } },
    ];
    expect(states(product(), bill('cart', [KURTA]), stole, ['payment', [['Total', 1798]]]).at(-1)).toBe('balanced 0');
    expect(states(product(), stole, ['payment', [['Total', 1798]]]).at(-1)).toBe('balanced 0');
    expect(states(stole, product(), stole, ['payment', [['Total', 499]]]).at(-1)).toBe('balanced 0');
  });
  test('or a sum of the goods beside a new fee', () => {
    const summary: Step = [
      'payment',
      [
        ['Subtotal', 1398],
        ['Handling fee', 15],
        ['Total', 1413],
      ],
    ];
    const { steps, components } = readLedger(journeyOf(product(), bill('cart', [KURTA, ['Cover', 99]]), summary));
    expect(steps[2]).toMatchObject({ state: 'balanced', readings: [{ changes: 0 }] });
    expect(components.map(({ key, lastStep }) => [key, lastStep])).toEqual([
      ['block print kurta', 'o3'],
      ['cover', 'o3'],
      ['handling fee', 'o3'],
    ]);
  });
  test('or sums the goods up and names only what was added since', () => {
    const summary = (added: number, total: number): Step => [
      'address',
      [
        ['Total MRP', 1999],
        ['Discount on MRP', 700],
        ['Keepsake box', added],
        ['To pay', total],
      ],
    ];
    const cart = bill('cart', [KURTA]);
    expect(states(product(), cart, summary(75, 1374)).at(-1)).toBe('balanced 0');
    expect(only([product(), cart, summary(75, 1374)], 'Keepsake box')).toMatchObject({ amount: 7500, chosen: false });
    expect(states(product(), cart, summary(75, 1424)).at(-1)).not.toBe('balanced 0');
  });
  test('or one that leaves out a charge it named before', () => {
    const cart = bill('cart', [KURTA, ['Delivery', 49]]);
    expect(states(product(), cart, ['payment', [KURTA, ['Total', 1348]]]).at(-1)).toBe('balanced 0');
  });
});

describe('the same thing at every step', () => {
  test('is followed through small changes of wording', () => {
    const { components } = readLedger(
      journeyOf(
        product(),
        bill('cart', [
          ['Block print kurta', 1299],
          ['Shipping', 49],
        ]),
        bill('payment', [
          ['BLOCK PRINT KURTA - M  x 1', 1299],
          ['Delivery charges', 49],
        ]),
      ),
    );
    expect(components.map(({ key, label, lastStep }) => [key, label, lastStep])).toEqual([
      ['block print kurta', 'Block print kurta', 'o3'],
      ['delivery', 'Shipping', 'o3'],
    ]);
  });
  test('starts again under the same key when its amount changes', () => {
    const { components } = readLedger(
      journeyOf(
        product(),
        bill('cart', [KURTA, ['Delivery', 49]]),
        bill('payment', [
          ['Block print kurta', 1399],
          ['Shipping', 99],
        ]),
      ),
    );
    expect(
      components.map(({ key, amount, lastStep, chosen, shownBefore }) => [key, amount, lastStep, chosen, shownBefore]),
    ).toEqual([
      ['block print kurta', 129_900, 'o2', true, 'amount'],
      ['delivery', 4_900, 'o2', false, 'no'],
      ['block print kurta', 139_900, 'o3', true, 'no'],
      ['delivery', 9_900, 'o3', false, 'no'],
    ]);
  });
  test('two lines with one name stay two things, matched by amount', () => {
    const two = (first: number, second: number): Line[] => [
      ['Block print kurta', first],
      ['Block print kurta', second],
    ];
    const { components } = readLedger(
      journeyOf(product(), bill('cart', two(1299, 1499)), bill('payment', two(1499, 1299))),
    );
    expect(components.map(({ key, amount, lastStep }) => [key, amount, lastStep])).toEqual([
      ['block print kurta', 129_900, 'o3'],
      ['block print kurta #2', 149_900, 'o3'],
    ]);
  });
  test('rounding keeps its direction, so the parts still add up', () => {
    const cart: Step = [
      'cart',
      [
        ['Block print kurta', 1299.4],
        ['Round off', 0.4],
        ['Total', 1299],
      ],
    ];
    const payment: Step = [
      'payment',
      [
        ['Block print kurta', 1299.4],
        ['Round off', 0.6],
        ['Total', 1300],
      ],
    ];
    const { components } = readLedger(journeyOf(product(), cart, payment));
    expect(find(components, 'Round off').map(({ amount }) => amount)).toEqual([-40, 60]);
  });
  test('a bag with no total still counts as the first bill', () => {
    const cart: Step = ['cart', [KURTA, ['Cover', 99], ['Subtotal', 1398]]];
    const cover = only([product(), cart, bill('payment', [KURTA, ['Cover', 99]])], 'Cover');
    expect([cover.firstStep, cover.lastStep]).toEqual(['o2', 'o3']);
  });
  test('a bundle suggested on the product page is not a bag, a bag drawn over it is', () => {
    const rows = (region: PriceRow['region']): Line[] => [
      ['Block print kurta', 1299, { region }],
      ['Stole', 499, { region }],
      ['Total', 1798, { region: 'other' }],
    ];
    const read = (region: PriceRow['region']) => {
      const { components, last } = readLedger(journeyOf(product(), ['product', rows(region)]));
      return [components.length, last];
    };
    expect(read('other')).toEqual([0, null]);
    expect(read('cart-line')).toEqual([2, 179_800]);
  });
});

describe('what was shown before it was charged', () => {
  const fee = (label: string, amount: number, step: Step) =>
    only([step, bill('cart', [KURTA]), bill('payment', [KURTA, [label, amount]])], label).shownBefore;
  const noticed = (notice: Partial<Notice>, label: string, amount: number) =>
    fee(label, amount, product([], { notices: [notice] }));

  test.each<readonly [string, string, number, Step, Component['shownBefore']]>([
    ['nothing', 'Platform fee', 29, product(), 'no'],
    ['the same row', 'Delivery', 49, product([['Shipping', 49]]), 'amount'],
    ['a row with a larger amount', 'Delivery', 49, product([['Delivery', 99]]), 'amount'],
    ['a row with a smaller amount', 'Delivery', 99, product([['Delivery', 49]]), 'no'],
    ['a struck row', 'Delivery', 49, product([['Delivery', 49, { struck: true }]]), 'no'],
    ['a free row', 'Delivery', 49, product([['Delivery', 0, { free: true }]]), 'no'],
    ['a tax said to be inside', 'GST', 62, product([['GST (included)', 62]]), 'no'],
    ['a tax of another size', 'GST', 65, product([['Taxes', 62]]), 'amount'],
    ['another fee', 'Platform fee', 29, product([['Handling fee', 29]]), 'no'],
    [
      'a choice that names its price',
      'Express delivery',
      99,
      product([], { controls: [{ text: 'Express delivery', kind: 'radio', amount: rupees(99) }] }),
      'amount',
    ],
    [
      'a choice with no price',
      'Express delivery',
      99,
      product([], { controls: [{ text: 'Express delivery', kind: 'radio' }] }),
      'no',
    ],
    [
      'a dialog that names it',
      'COD charges',
      40,
      product([], {
        dialogs: [
          {
            id: 'o1.d1',
            key: 'cod',
            text: 'Cash on delivery costs \u20b940 more',
            asks: 'other',
            controls: [],
            blocking: true,
            rect: box,
            origin: PAGE,
          },
        ],
      }),
      'amount',
    ],
  ])('%s', (_, label, amount, step, expected) => {
    expect(fee(label, amount, step)).toBe(expected);
  });

  test.each<readonly [Partial<Notice>, string, number, Component['shownBefore']]>([
    [{ kind: 'delivery-later', text: 'Delivery calculated at checkout' }, 'Shipping fee', 49, 'notice'],
    [{ kind: 'delivery-later', text: 'Shipping and taxes calculated at checkout' }, 'GST', 65, 'notice'],
    [{ kind: 'delivery-later', text: 'आगे बताया जाएगा' }, 'Delivery', 49, 'notice'],
    [{ kind: 'delivery-later', text: 'Delivery from \u20b949' }, 'Delivery', 49, 'amount'],
    [{ kind: 'delivery-later', text: 'Delivery', amount: rupees(99) }, 'Delivery', 49, 'amount'],
    [{ kind: 'delivery-later', text: 'Free delivery above \u20b9999' }, 'Delivery', 49, 'notice'],
    [{ kind: 'delivery-later', text: 'Delivery calculated at checkout' }, 'Platform fee', 29, 'no'],
    [{ kind: 'delivery-later', text: 'Delivery and other charges at checkout' }, 'Platform fee', 29, 'no'],
    [{ kind: 'tax-later', text: 'Taxes extra' }, 'GST', 65, 'notice'],
    [{ kind: 'fee-notice', text: 'Platform fee of \u20b929 applies' }, 'Platform charges', 29, 'amount'],
    [{ kind: 'fee-notice', text: 'A platform fee applies' }, 'Platform fee', 29, 'notice'],
    [{ kind: 'fee-notice', text: 'A fee applies', amount: rupees(29) }, 'Platform fee', 29, 'amount'],
    [{ kind: 'fee-notice', text: 'Additional charges may apply' }, 'Platform fee', 29, 'notice'],
    [{ kind: 'fee-notice', text: 'A handling fee applies' }, 'Platform fee', 29, 'no'],
    [{ kind: 'recurring', text: 'Platform fee each month' }, 'Platform fee', 29, 'no'],
  ])('%j then %s', (notice, label, amount, expected) => {
    expect(noticed(notice, label, amount)).toBe(expected);
  });

  test('a charge at the first bill is compared with the product page', () => {
    const at = (extra: readonly Line[]) =>
      only([product(extra), bill('cart', [KURTA, ['Delivery', 49]])], 'Delivery').shownBefore;
    expect([at([]), at([['Delivery', 49, { region: 'product' }]])]).toEqual(['no', 'amount']);
  });
  test('a fee is known again by its own words and its amount', () => {
    const at = (row: Line) =>
      only([product([row]), bill('cart', [KURTA, ['Remote area charge', 60]])], 'Remote area charge').shownBefore;
    expect(at(['For a remote area we ask', 60, { region: 'other' }])).toBe('amount');
    expect(at(['For a remote area we ask', 40, { region: 'other' }])).toBe('no');
    expect(at(['Remote control car', 60, { region: 'other' }])).toBe('no');
  });
  test('goods are shown by their own page, by the piece', () => {
    const twice = only([product(), bill('cart', [['Block print kurta', 2598, { quantity: 2 }]])], 'Block print kurta');
    expect(twice).toMatchObject({ advertised: true, chosen: true, shownBefore: 'amount' });
  });
});

describe('what the shopper chose', () => {
  const isChosen = (label: string, amount: number, input: Input, before: Input = {}) =>
    only([product(), bill('cart', [KURTA], before), bill('payment', [KURTA, [label, amount]], input)], label).chosen;
  const cover = (input: Input) => isChosen('Fabric care cover', 99, input);
  const act = (action: Partial<ShopperAction> & { readonly text?: string }): Input => ({ actions: [action] });
  const radio = { role: 'radio', name: '', css: '' };

  test.each<readonly [string, Input, boolean]>([
    ['nothing was done', {}, false],
    ['its button was clicked', act({ text: 'Add fabric care cover' }), true],
    ['a button about it was clicked', act({ text: 'Add', about: 'Fabric care cover \u20b999' }), true],
    ['a button with its name was clicked', act({ text: 'Fabric care cover' }), true],
    [
      'a link with its name was followed',
      act({ target: { role: 'link', name: '', text: 'Fabric care cover', css: '' } }),
      false,
    ],
    ['another thing was added', act({ text: 'Add gift wrap' }), false],
    ['the shopper went on', act({ text: 'Continue', about: 'Fabric care cover' }), false],
    ['it was refused', act({ text: 'No thanks', about: 'Fabric care cover' }), false],
    ['it was taken out', act({ did: 'untick', text: 'Fabric care cover' }), false],
    ['its dialog was closed', act({ did: 'dismiss', about: 'Fabric care cover' }), false],
    ['it was read about', act({ text: 'What is a fabric care cover?' }), false],
    [
      'it was refused in words of the shop',
      {
        actions: [{ text: 'I will risk it', about: 'Protect it with a fabric care cover' }],
        controls: [{ text: 'I will risk it', kind: 'decline' }],
      },
      false,
    ],
    [
      'its box was ticked by hand',
      { controls: [{ text: 'Fabric care cover', kind: 'checkbox', checked: true, touched: true }] },
      true,
    ],
    [
      'its box was already ticked',
      { controls: [{ text: 'Fabric care cover', kind: 'checkbox', checked: true }] },
      false,
    ],
    [
      'a box with another price was ticked',
      { controls: [{ text: 'Fabric care cover', kind: 'checkbox', checked: true, touched: true, amount: rupees(49) }] },
      false,
    ],
  ])('goods: %s', (_, input, expected) => {
    expect(cover(input)).toBe(expected);
  });

  test.each<readonly [string, string, Input, boolean]>([
    ['COD charges', 'cash on delivery was picked', act({ target: { ...radio, text: 'Cash on Delivery' } }), true],
    ['Cash handling fee', 'cash was chosen', act({ did: 'choose', text: 'Pay cash at the door' }), true],
    ['COD charges', 'another way to pay was picked', act({ target: { ...radio, text: 'UPI' } }), false],
    ['Express delivery', 'it was picked', act({ target: { ...radio, text: 'Express delivery \u20b999' } }), true],
    ['Delivery', 'the shopper went on to delivery', act({ text: 'Delivery' }), false],
    ['Platform fee', 'its name was pressed to read about it', act({ text: 'Platform fee' }), false],
    ['Gift wrap', 'it was added', act({ text: 'Add gift wrap' }), true],
    ['Tip', 'a tip was given', act({ text: '\u20b920', about: 'Tip your delivery partner' }), true],
    ['GST', 'anything was done', act({ text: 'Apply' }), false],
  ])('%s: %s', (label, _, input, expected) => {
    expect(isChosen(label, 20, input)).toBe(expected);
  });

  test('only what was done since the last bill without it counts', () => {
    const add = act({ text: 'Add fabric care cover' });
    expect(isChosen('Fabric care cover', 99, {}, add)).toBe(false);
    const steps = [product(), bill('cart', [KURTA]), ['address', [['Total', 1299]], add] as const];
    expect(only([...steps, bill('payment', [KURTA, ['Fabric care cover', 99]])], 'Fabric care cover').chosen).toBe(
      true,
    );
  });
});

describe('the product itself', () => {
  const add = { actions: [{ text: 'Add to bag' }] };
  const chosen = (...steps: readonly Step[]) =>
    readLedger(journeyOf(...steps)).components.map(({ label, chosen, advertised }) => [label, chosen, advertised]);

  test('is chosen because its page was open, and something that borrows its name is not', () => {
    expect(chosen(product(), bill('cart', [KURTA, ['Block print kurta care kit', 99]], add))).toEqual([
      ['Block print kurta', true, true],
      ['Block print kurta care kit', false, false],
    ]);
  });
  test('is chosen but not advertised at another price', () => {
    expect(chosen(product(), bill('cart', [['Block print kurta', 1399]], add))).toEqual([
      ['Block print kurta', true, false],
    ]);
  });
  test('may have another name when it is alone', () => {
    expect(chosen(product(), bill('cart', [['Article 4471', 1299]]))).toEqual([['Article 4471', true, true]]);
    expect(chosen(product(), bill('cart', [['Article 4471', 1399]], add))).toEqual([['Article 4471', true, false]]);
    expect(chosen(product(), bill('cart', [['Article 4471', 1399]]))).toEqual([['Article 4471', false, false]]);
  });
  test('is counted by its clicks when no product page was read', () => {
    const blank: Step = ['other', []];
    const two = bill('cart', [KURTA, ['Stole', 499]], add);
    expect(chosen(blank, two).map(([, isChosen]) => isChosen)).toEqual([true, false]);
    const twice = { actions: [...add.actions, { text: 'Buy now' }] };
    expect(chosen(blank, bill('cart', [KURTA, ['Stole', 499]], twice)).map(([, isChosen]) => isChosen)).toEqual([
      true,
      true,
    ]);
  });
  test('is taken as chosen when the recording starts at the bag', () => {
    expect(chosen(bill('cart', [KURTA, ['Stole', 499]])).map(([, isChosen]) => isChosen)).toEqual([true, true]);
  });
  test('gives the first price, whichever page was opened first', () => {
    const stole: Step = [
      'product',
      [['Stole', 499, { region: 'product' }]],
      { offer: { title: 'Stole', price: rupees(499), inStock: true } },
    ];
    expect(readLedger(journeyOf(stole, product(), bill('cart', [KURTA]))).first).toBe(129_900);
    expect(readLedger(journeyOf(stole, product())).first).toBe(49_900);
    expect(readLedger(journeyOf(bill('cart', [KURTA]))).first).toBeNull();
  });
});

describe('goods that are only ever summed up', () => {
  const summed = (amount: number, step = product()) =>
    readLedger(
      journeyOf(step, [
        'payment',
        [
          ['Subtotal', amount],
          ['Fee', 10],
          ['Total', amount + 10],
        ],
      ]),
    ).components.map(({ label, chosen, shownBefore }) => [label, chosen, shownBefore]);
  test('are the product when the price is the same', () => {
    expect(summed(1299)[0]).toEqual(['Block print kurta', true, 'amount']);
  });
  test('are the product when it is some number of them', () => {
    expect(summed(2598)[0]).toEqual(['Subtotal', true, 'amount']);
  });
  test('leave a rest when no number of them adds up to it', () => {
    const { steps, components } = readLedger(
      journeyOf(product(), [
        'payment',
        [
          ['Subtotal', 1398],
          ['Fee', 10],
          ['Total', 1408],
        ],
      ]),
    );
    expect(steps[1]).toMatchObject({ state: 'remainder', readings: [{ remainder: 9900 }] });
    expect(components.map(({ label }) => label)).toEqual(['Block print kurta', 'Fee']);
  });
  test('may cost more once the shopper added something from a list', () => {
    const add = { actions: [{ text: 'Add to bag' }, { text: 'Add to bag' }] };
    const { steps, components } = readLedger(
      journeyOf(product(), [
        'cart',
        [
          ['Subtotal', 1798],
          ['Total', 1798],
        ],
        add,
      ]),
    );
    expect(steps[1]?.state).toBe('balanced');
    expect(components).toMatchObject([{ label: 'Subtotal', chosen: true, advertised: false }]);
  });
  test('are not doubted when no product page was read', () => {
    expect(summed(1398, ['other', []])[0]).toEqual(['Subtotal', true, 'no']);
  });
  test('may not grow between two steps without a rest', () => {
    const at = (subtotal: number): Step => [
      'payment',
      [
        ['Subtotal', subtotal],
        ['Total', subtotal],
      ],
    ];
    expect(states(product(), bill('cart', [KURTA]), at(1328)).at(-1)).toBe('remainder 29');
    expect(states(['other', []], at(1398), at(1427)).at(-1)).toBe('remainder 29');
  });
  test('are the lines beside the summary when those do not add up to it', () => {
    const lines: Line[] = [
      ['Block print kurta', 1299, { region: 'cart-line', group: 'lines' }],
      ['Subtotal', 1200],
      ['Total', 1200],
    ];
    expect(readLedger(journeyOf(product(), ['cart', lines])).components.map(({ label }) => label)).toEqual([
      'Block print kurta',
    ]);
  });
  test('add nothing new when the goods are already known', () => {
    const cart = bill('cart', [KURTA, ['Stole', 499], ['Mask', 99]]);
    const later: Step = [
      'payment',
      [
        ['Subtotal', 1798],
        ['Total', 1798],
      ],
    ];
    expect(readLedger(journeyOf(product(), cart, later)).components).toHaveLength(3);
  });
});

describe('a page that floods the ledger', () => {
  test('stays inside the limits of the contract and keeps the charges', () => {
    const many = (seq: number): Line[] =>
      Array.from({ length: 150 }, (_, index) => [
        `Thing ${String.fromCharCode(97 + seq)}${'x'.repeat(index)}`,
        1 + index,
      ]);
    const steps = [0, 1, 2, 3].map((seq) => bill('cart', [...many(seq), [`Code${seq} fee`, 5]]));
    const { components, steps: read } = readLedger(journeyOf(...steps));
    expect(components).toHaveLength(400);
    expect(components.filter(({ role }) => role === 'fee')).toHaveLength(4);
    expect(read.every(({ readings }) => readings.every(({ rows }) => rows.length <= 400))).toBe(true);
  });
  test('does not carry a bag that would not fit', () => {
    const cart = bill(
      'cart',
      Array.from({ length: 399 }, (_, index): Line => [`Thing ${'x'.repeat(index % 150)}`, 1 + index]),
    );
    const later: Step = [
      'payment',
      [
        ['Delivery', 49],
        ['Total', 100],
      ],
    ];
    expect(readLedger(journeyOf(cart, later)).steps[1]?.readings[0]?.rows).toHaveLength(2);
  });
});
