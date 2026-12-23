// Random bills with a known truth: which rows are paid for, and what they add up to.
import * as fc from 'fast-check';
import type { Paise, PriceRow } from '../../src/index.ts';
import { makeRow } from './build.ts';

type RowInput = Parameters<typeof makeRow>[2];

/** Labels a careful shop would use. The wording alone says what each row is. */
export const LABELS = {
  item: [
    'Block print kurta',
    'Chanderi dupatta',
    'Kolhapuri chappal, tan',
    'Steel tiffin box',
    'Total comfort cushion',
    'Kids delivery van toy',
    'सूती कुर्ता',
    'Haldi soap',
  ],
  discount: [
    'Discount',
    'Coupon discount',
    'Bag discount',
    'Promo (KAPAS10)',
    'Prepaid offer',
    'Chhoot',
    'छूट',
    'कूपन छूट',
    '10% off',
  ],
  saving: ['You save', 'Total savings', 'You will save', 'Aapki bachat', 'आपकी बचत'],
  'tax-included': [
    'GST (included)',
    'Inclusive of all taxes',
    'Includes GST',
    'Tax incl. in price',
    'जीएसटी (शामिल)',
    'सभी करों सहित',
    'GST shamil',
  ],
  'tax-added': ['GST (5%)', 'GST', 'Taxes', 'Estimated tax', '18% IGST', 'Tax & charges', 'जीएसटी', 'टैक्स'],
  delivery: [
    'Delivery',
    'Delivery charges',
    'Shipping',
    'Shipping fee',
    'Express delivery',
    'Courier charges',
    'Delivery ka kharcha',
    'डिलीवरी शुल्क',
    'शिपिंग',
  ],
  fee: [
    'Platform fee',
    'Convenience fee',
    'Handling charges',
    'Packaging charges',
    'COD charges',
    'Cash on delivery fee',
    'Small cart fee',
    'Gift wrap',
    'Suvidha shulk',
    'Packing ka kharcha',
    'प्लेटफॉर्म शुल्क',
    'हैंडलिंग शुल्क',
  ],
  tip: ['Tip your delivery partner', 'Tip', 'Donation', 'Donate to a weavers school', 'दान', 'Daan'],
  'round-off': ['Round off', 'Rounding', 'Rounded off', 'Round-off adjustment', 'राउंड ऑफ'],
  subtotal: ['Subtotal', 'Sub-total', 'Item total', 'Price (2 items)', 'Order value', 'उप-योग'],
  'list-price': ['MRP', 'M.R.P.', 'List price', 'एमआरपी'],
  quantity: ['Qty 2', 'Unit price', '2 x', 'Quantity: 2'],
  total: [
    'Total',
    'Grand total',
    'Order total',
    'Amount payable',
    'To pay',
    'Total amount (incl. of all taxes)',
    'Total (3 items)',
    'कुल राशि',
    'कुल देय राशि',
    'Kul rashi',
    'Aapko dena hai',
  ],
} as const;

const label = (role: keyof typeof LABELS) => fc.constantFrom(...LABELS[role]);
const paise = (min: number, max: number) => fc.integer({ min, max }).map((amount) => amount as Paise);
/** Shops mostly charge whole rupees, which is also what makes two sums meet by chance. */
const price = (min: number, max: number) =>
  fc.oneof(
    { weight: 4, arbitrary: paise(min, max).map((amount) => (amount * 100) as Paise) },
    paise(min * 100, max * 100),
  );

export interface PlannedRow extends RowInput {
  /** What the row adds to the bill: its amount, less, or nothing. */
  readonly counts: number;
}

export interface Bill {
  readonly rows: readonly PriceRow[];
  /** What the shopper truly pays for: "row id, amount", in page order. */
  readonly paid: readonly string[];
  readonly right: Paise;
  readonly shown: Paise;
}

const some = <T>(value: fc.Arbitrary<T>, freq = 2) => fc.option(value, { nil: undefined, freq });
const charge = (role: keyof typeof LABELS, min: number, max: number) =>
  fc.record({ label: label(role), amount: price(min, max) }).map((row): PlannedRow => ({ ...row, counts: row.amount }));
const note = (role: keyof typeof LABELS, min: number, max: number) =>
  fc.record({ label: label(role), amount: price(min, max) }).map((row): PlannedRow => ({ ...row, counts: 0 }));

const itemRow = fc
  .record({ label: label('item'), amount: price(99, 4999), region: fc.constantFrom('cart-line' as const) })
  .map((row): PlannedRow => ({ ...row, counts: row.amount }));
const struckRow = fc
  .record({ label: label('item'), amount: price(99, 9999) })
  .map((row): PlannedRow => ({ ...row, struck: true, region: 'cart-line', counts: 0 }));
const discountRow = fc
  .record({ label: label('discount'), amount: price(5, 90), minus: fc.boolean() })
  .map((row): PlannedRow => ({ ...row, counts: -row.amount }));
const roundOffRow = fc
  .record({ label: label('round-off'), amount: paise(1, 99), down: fc.boolean(), isPrinted: fc.boolean() })
  .map(
    ({ down, isPrinted, ...row }): PlannedRow => ({
      ...row,
      minus: down && isPrinted,
      counts: down ? -row.amount : row.amount,
    }),
  );

const ordinaryRows = fc
  .record({
    struck: fc.array(struckRow, { maxLength: 2 }),
    items: fc.array(itemRow, { minLength: 1, maxLength: 5 }),
    quantity: some(note('quantity', 99, 4999), 5),
    hasSubtotal: fc.boolean(),
    subtotalLabel: label('subtotal'),
    saving: some(note('saving', 10, 900)),
    discount: some(discountRow),
    taxIncluded: some(note('tax-included', 5, 900)),
    taxAdded: some(charge('tax-added', 5, 900)),
    delivery: some(
      fc.oneof(
        charge('delivery', 19, 199),
        label('delivery').map((text): PlannedRow => ({ label: text, amount: 0 as Paise, free: true, counts: 0 })),
      ),
    ),
    fees: fc.array(charge('fee', 1, 99), { maxLength: 2 }),
    tip: some(charge('tip', 5, 100)),
    roundOff: some(roundOffRow),
  })
  .map(({ struck, items, hasSubtotal, subtotalLabel, ...rest }): PlannedRow[] => {
    const goods = items.reduce((sum, { amount }) => sum + amount, 0) as Paise;
    const subtotal = hasSubtotal ? [{ label: subtotalLabel, amount: goods, counts: 0 }] : [];
    const { quantity, saving, discount, taxIncluded, taxAdded, delivery, fees, tip, roundOff } = rest;
    const others = [quantity, saving, discount, taxIncluded, taxAdded, delivery, ...fees, tip, roundOff];
    return [...struck, ...items, ...subtotal, ...others.filter((row) => row !== undefined)];
  });

/** Summaries that stand for the goods with a list price or a subtotal, as many Indian shops print them. */
const summedRows = fc
  .record({
    name: fc.constantFrom('Total MRP', 'Price (3 items)', 'Subtotal', 'Item total', 'Bag MRP', 'MRP', 'कुल एमआरपी'),
    amount: price(200, 9999),
    discount: some(discountRow, 5),
    delivery: some(charge('delivery', 19, 199)),
    fee: some(charge('fee', 1, 99)),
    saving: some(note('saving', 10, 900)),
  })
  .map(({ name, amount, discount, delivery, fee, saving }): PlannedRow[] =>
    [{ label: name, amount, counts: amount }, discount, delivery, fee, saving].filter((row) => row !== undefined),
  );

const isPositive = (rows: readonly PlannedRow[]) => rows.reduce((sum, { counts }) => sum + counts, 0) > 0;

const toBill = (planned: readonly PlannedRow[], name: string, off: number, total: Partial<RowInput> = {}): Bill => {
  const right = planned.reduce((sum, { counts }) => sum + counts, 0) as Paise;
  const shown = (right + off) as Paise;
  const rows = planned.map(({ counts: _, ...row }, index) =>
    makeRow(`o1.r${index + 1}`, index, { emphasis: 0, ...row }),
  );
  const last = makeRow(`o1.r${rows.length + 1}`, rows.length, { label: name, amount: shown, emphasis: 2, ...total });
  const paid = planned.flatMap(({ counts }, index) => (counts === 0 ? [] : [`o1.r${index + 1} ${counts}`]));
  return { rows: [...rows, last], paid, right, shown };
};

/** Bills whose words mean what they say and whose total is right. */
export const ordinaryBill = fc
  .tuple(fc.oneof({ weight: 3, arbitrary: ordinaryRows }, summedRows).filter(isPositive), label('total'))
  .map(([planned, name]) => toBill(planned, name, 0));

/** The same bills with a total that is off by an amount the page does not explain. */
export const wrongBill = fc
  .tuple(ordinaryRows.filter(isPositive), label('total'), price(1, 199))
  .map(([planned, name, off]) => toBill(planned, name, off));

type Twist = (rows: readonly PlannedRow[], amount: Paise) => PlannedRow[];

/** One thing each that a real page gets wrong or leaves unsaid. The total is still right. */
export const TWISTS: Readonly<Record<string, Twist>> = {
  'a coupon code instead of a name': (rows, amount) => [...rows, { label: 'KAPAS10', amount, counts: -amount }],
  'a tax inside the price that does not say so': (rows, amount) => [...rows, { label: 'GST', amount, counts: 0 }],
  'a tax called included that was added': (rows, amount) => [
    ...rows,
    { label: 'GST (included)', amount, counts: amount },
  ],
  'a donation shown but not taken': (rows, amount) => [...rows, { label: 'Donate to weavers', amount, counts: 0 }],
  'a saving that is really taken off': (rows, amount) => [...rows, { label: 'You save', amount, counts: -amount }],
  'a discount already inside the prices': (rows, amount) => [...rows, { label: 'Discount', amount, counts: 0 }],
  'a delivery charge that was waived': (rows, amount) => [...rows, { label: 'Delivery', amount, counts: 0 }],
  'a row with no words': (rows, amount) => [...rows, { label: '', amount, counts: amount }],
  'a price for one piece': (rows) =>
    rows.map((row) =>
      row.region === 'cart-line' && !row.struck ? { ...row, quantity: 2, counts: 2 * row.amount } : row,
    ),
};

const plainRows = fc
  .tuple(
    fc.array(itemRow, { minLength: 1, maxLength: 4 }),
    some(charge('delivery', 19, 199)),
    some(charge('fee', 1, 99)),
    some(discountRow),
  )
  .map(([items, ...others]) => [...items, ...others.filter((row) => row !== undefined)]);

/** Bills with one or two of those twists, or with no word for the total. */
export const awkwardBill = fc
  .record({
    rows: plainRows,
    twists: fc.uniqueArray(fc.constantFrom(...Object.keys(TWISTS)), { minLength: 1, maxLength: 2 }),
    amounts: fc.tuple(price(5, 90), price(5, 90)),
    name: fc.oneof({ weight: 4, arbitrary: label('total') }, fc.constantFrom('', 'Final')),
  })
  .map(({ rows, twists, amounts, name }) => ({
    twists,
    planned: twists.reduce(
      (done, twist, index) => TWISTS[twist]?.(done, amounts[index] ?? amounts[0]) ?? done,
      rows as PlannedRow[],
    ),
    name,
  }))
  .filter(({ planned }) => isPositive(planned))
  .map(({ planned, name, twists }) => ({ ...toBill(planned, name, 0), twists }));

/** A second bill on the same page, such as a small bag that slides over it. Its ids follow the first. */
export const besideIt = (bill: Bill, other: Bill): readonly PriceRow[] => [
  ...bill.rows,
  ...other.rows.map((row, index) => ({
    ...row,
    id: `o1.r${bill.rows.length + index + 1}`,
    group: 'small bag',
    region: 'other' as const,
    rect: { ...row.rect, x: 700 },
  })),
];
