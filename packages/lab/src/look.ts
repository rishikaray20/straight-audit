// What makes two honest shops differ: markup, price format, colours, wording of the total and paths.
import { PRICE_SHAPES, type PriceShape } from './money.ts';
import type { Dice } from './random.ts';

export const BILL_SHAPES = ['table', 'list', 'rows', 'nested'] as const;
export type BillShape = (typeof BILL_SHAPES)[number];

export interface Look {
  readonly bill: BillShape;
  readonly price: PriceShape;
  /** The bag and the bill may write prices differently from the product page. */
  readonly bagPrice: PriceShape;
  readonly recap: 'items' | 'subtotal' | 'mrp';
  readonly theme: 'indigo' | 'madder' | 'neem' | 'slate';
  readonly fields: 'for' | 'wrap' | 'placeholder';
  readonly popup: 'labelled' | 'native' | 'plain';
  readonly sizes: 'radios' | 'select';
  readonly total: 0 | 1 | 2 | 3;
  readonly paths: 0 | 1 | 2;
  readonly jsonLd: 'yes' | 'no';
  readonly delivery: 'says-free' | 'says-nothing';
}

export const lookFrom = (seeded: Dice): Look => {
  const shown = seeded.pick(PRICE_SHAPES);
  return {
    bill: seeded.pick(BILL_SHAPES),
    price: shown,
    bagPrice: shown,
    recap: seeded.pick(['items', 'subtotal', 'mrp']),
    theme: seeded.pick(['indigo', 'madder', 'neem', 'slate']),
    fields: seeded.pick(['for', 'wrap', 'placeholder']),
    popup: seeded.pick(['labelled', 'native', 'plain']),
    sizes: seeded.pick(['radios', 'select']),
    total: seeded.pick([0, 1, 2, 3]),
    paths: seeded.pick([0, 1, 2]),
    jsonLd: seeded.pick(['yes', 'no']),
    delivery: seeded.pick(['says-free', 'says-nothing']),
  };
};
