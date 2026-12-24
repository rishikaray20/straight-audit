import { describe, expect, test } from 'vitest';
import type { PriceRow } from '../../src/index.ts';
import { keyOf } from '../../src/ledger/keys.ts';
import { roleOf, toEntry } from '../../src/ledger/roles.ts';
import { likeness, namesThing, phrase, sumsOf, withoutQuantity } from '../../src/ledger/words.ts';
import { makeRow, rupees } from '../fixtures/index.ts';

const row = (label: string, input: Partial<PriceRow> = {}) =>
  makeRow('o1.r1', 0, { label, amount: rupees(20), ...input });

/** Labels by the role they start with. A sign is given where it is not the usual one for the role. */
const LABELS: readonly (readonly [string, readonly string[]])[] = [
  ['total 0', ['Total', 'Grand Total (incl. of all taxes)', 'Order total', 'Amount payable', 'Payable now', 'To pay']],
  [
    'total 0',
    ["You'll pay", 'Amount to be paid', 'Balance due', 'Total after discount', 'Total (3 items)', 'Bag total'],
  ],
  ['total 0', ['Total INR', 'Kul rashi', 'Kul bhugtan', 'Aapko dena hai', 'कुल राशि', 'कुल देय राशि', 'भुगतान राशि']],
  ['subtotal 0', ['Subtotal', 'Sub-total (2 items)', 'Item(s) total', 'Total MRP', 'MRP total', 'Price (2 items)']],
  ['subtotal 0', ['Order value', 'Total before tax', 'Subtotal after discount', 'Discounted price', 'उप-योग', 'मूल्य']],
  ['subtotal 0', ['Samaan ki keemat', 'Items ka total', 'Kul MRP', 'Cheezon ka kul mol', 'Up-yog', 'Goods value']],
  ['subtotal 0', ['वस्तुओं का मूल्य', 'सामान की कीमत', 'कुल एमआरपी', 'आइटम का जोड़', 'कुल सामान (2)']],
  ['total 0', ['Kul keemat', 'Total rakam', 'कुल कीमत', 'कुल योग', 'कुल रकम']],
  ['item 1', ['Kurte ka daam', 'साड़ी का दाम', 'Saamaan dhone ka brush']],
  ['list-price 0', ['MRP', 'M.R.P. (inclusive of all taxes)', 'List price', 'Original price', 'एमआरपी']],
  [
    'discount -1',
    ['Discount', 'Discount on MRP', 'Discount on delivery fee', 'Total MRP discount', 'Coupon (KAPAS10)'],
  ],
  ['discount -1', ['Coupon savings', '10% off', 'Store credits', 'Prepaid offer', 'Chhoot', 'छूट', 'कूपन छूट']],
  ['discount 0', ['You save', "You'll save", 'Total savings', 'Aapki bachat', 'आपकी बचत', 'कुल बचत']],
  ['tax-included 0', ['GST (included)', 'Inclusive of all taxes', 'Including Rs 61 in taxes', 'Taxes included']],
  ['tax-included 0', ['जीएसटी (शामिल)', 'सभी करों सहित', 'GST shamil']],
  [
    'tax-added 1',
    ['GST', 'IGST @ 5%', 'CGST (2.5%)', 'Estimated tax', 'Taxes & charges', 'GST extra', 'टैक्स', 'जीएसटी'],
  ],
  ['tax-added 1', ['Restaurant GST', 'Excluding taxes']],
  ['delivery 1', ['Delivery', 'Shipping & handling', 'Shipping charges (incl. GST)', 'Courier charges', 'Express']],
  ['delivery 1', ['Delivery ka kharcha', 'डिलीवरी शुल्क', 'शिपिंग', 'Deliver by tomorrow']],
  ['delivery 1', ['Priority, 24 hours', 'Fast (by tomorrow)', 'Regular, 6 to 8 working days', 'जल्दी, कल तक']],
  ['item 1', ['Quick dry towel', 'Regular fit shirt', 'Overnight cream']],
  ['fee 1', ['Platform fee', 'Convenience charges', 'Offer processing fee', 'Packaging', 'Gift wrap', 'Rain surge']],
  ['fee 1', ['COD charges', 'Cash on delivery', 'Pay on delivery fee', 'C.O.D. fee', 'कैश ऑन डिलीवरी शुल्क']],
  ['fee 1', ['Suvidha shulk', 'Packing ka kharcha', 'सुविधा शुल्क', 'प्लेटफ़ॉर्म शुल्क']],
  ['tip 1', ['Tip your delivery partner', 'Donation', 'Contribute to a school', 'Round up as a donation', 'दान']],
  ['quantity 0', ['Qty', 'Quantity: 2', 'Unit price', '2 x']],
  ['unread 0', ['', 'EMI from', 'Per month']],
  ['item 1', ['Block print kurta', '2 x Kurta', 'Total Fitness band', 'Round neck tee', 'Shipping insurance']],
];

describe('what a row is called', () => {
  test.each(LABELS.flatMap(([expected, labels]) => labels.map((label) => [label, expected] as const)))(
    '%j reads as %s',
    (label, expected) => {
      const entry = toEntry(row(label));
      const role = roleOf(entry.row) === 'total' ? 'total' : entry.role;
      expect(`${role} ${entry.sign}`).toBe(expected);
    },
  );
  test('a line of the bag keeps its title, whatever words are in it', () => {
    const titles = [
      'Coupon holder',
      'Delivery van toy',
      'Total comfort cushion',
      'Tip top shoes',
      'GST guide book',
      '',
    ];
    expect(titles.map((label) => toEntry(row(label, { region: 'cart-line' })).role)).toEqual(titles.map(() => 'item'));
    expect(toEntry(row('Platform fee', { region: 'cart-line' })).role).toBe('fee');
  });
  test('the page can overrule the words', () => {
    const read = (label: string, input: Partial<PriceRow>) => {
      const { role, sign, amount } = toEntry(row(label, input));
      return [role, sign, amount];
    };
    expect(read('Kurta', { struck: true })).toEqual(['list-price', 0, 2000]);
    expect(read('KAPAS10', { minus: true })).toEqual(['discount', -1, 2000]);
    expect(read('Delivery', { minus: true })).toEqual(['discount', -1, 2000]);
    expect(read('Delivery', { free: true })).toEqual(['delivery', 1, 0]);
    expect(read('Express delivery', { region: 'option' })).toEqual(['delivery', 0, 2000]);
    expect(read('Kurta', { amount: rupees(99_999_999_999) })).toEqual(['unread', 0, 9_999_999_999_900]);
  });
  test('rounding is less than a rupee, so a larger one is a charge or a reduction', () => {
    const read = (amount: number, minus: boolean) => {
      const { role, sign } = toEntry(row('Round off', { amount: rupees(amount), minus }));
      return `${role} ${sign}`;
    };
    expect([read(0.4, false), read(0.4, true), read(1, false)]).toEqual(['round-off 1', 'round-off -1', 'round-off 1']);
    expect([read(1.01, false), read(9, false), read(9, true)]).toEqual(['fee 1', 'fee 1', 'discount -1']);
  });
});

describe('names that stay the same', () => {
  test.each([
    ['delivery', 'delivery', ['Delivery', 'SHIPPING charges', 'Delivery fee', 'डिलीवरी शुल्क', 'Standard  shipping']],
    ['fee', 'platform fee', ['Platform fee', 'platform charges', 'Platform Fee (incl. GST)', 'प्लेटफॉर्म शुल्क']],
    ['fee', 'packaging fee', ['Packaging charges', 'Packing fee', 'पैकिंग शुल्क']],
    ['fee', 'cash on delivery fee', ['COD charges', 'Cash on Delivery fee', 'Pay on delivery fee']],
    ['fee', 'bag fee', ['Bag charge']],
    ['fee', 'fee', ['Charges']],
    ['tax-added', 'tax', ['GST (5%)', 'Taxes', 'IGST']],
    ['tax-added', 'cgst', ['CGST (2.5%)', 'CGST']],
    ['tip', 'tip', ['Tip', 'Tip your delivery partner']],
    ['tip', 'donation', ['Donate Rs 10', 'दान']],
    ['round-off', 'round off', ['Rounding', 'राउंड ऑफ']],
    ['subtotal', 'subtotal', ['Subtotal', 'Item total']],
    [
      'item',
      'block print kurta',
      ['Block print kurta', 'BLOCK PRINT KURTA x 2', 'Block  print kurta (2)', '2 \u00d7 Block print kurta'],
    ],
    ['item', 'kurta', ['Kurta - 2 pcs', 'Kurta, Qty: 3']],
    ['item', 'item', ['']],
  ] as const)('%s %s', (role, key, labels) => {
    expect(labels.map((label) => keyOf(label, role))).toEqual(labels.map(() => key));
  });
  test('titles are alike only when one holds every word of the other', () => {
    expect(likeness(phrase('Block print kurta'), phrase('Block print kurta, madder red'))).toBe(3 / 5);
    expect(likeness(phrase('Block print kurta'), phrase('Block print saree'))).toBe(0);
    expect(likeness(phrase(''), phrase('Kurta'))).toBe(0);
    expect(withoutQuantity('Pack of 2 soaps')).toBe('pack of 2 soaps');
  });
  test('a short word on a control is a size or a colour, not a name', () => {
    expect(namesThing(phrase('Add cover'), phrase('Fabric care cover'))).toBe(true);
    expect(namesThing(phrase('Red'), phrase('Red polish kit'))).toBe(false);
    expect(namesThing(phrase('Add to bag'), phrase('Kurta'))).toBe(false);
  });
  test('sums are made from the first few amounts only', () => {
    expect([...sumsOf([1, 2, 4], 2)].sort()).toEqual([0, 1, 2, 3]);
  });
});
