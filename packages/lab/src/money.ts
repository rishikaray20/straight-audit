// The ways Indian shops write a price. Amounts are whole paise.
import { type El, h, type Nested } from './tree.ts';

export const PRICE_SHAPES = ['symbol', 'grouped', 'plain', 'slash', 'inr', 'split'] as const;
export type PriceShape = (typeof PRICE_SHAPES)[number];

const grouped = (rupees: number) => {
  const digits = String(rupees);
  const head = digits.slice(0, -3).replace(/\B(?=(\d\d)+$)/g, ',');
  return head ? `${head},${digits.slice(-3)}` : digits;
};

const parts = (paise: number) => {
  const whole = Math.abs(paise);
  const cents = String(whole % 100).padStart(2, '0');
  return { rupees: Math.floor(whole / 100), cents, odd: cents === '00' ? '' : `.${cents}` };
};

const WRITE: Readonly<Record<PriceShape, (paise: number) => string>> = {
  symbol: (paise) => `\u20b9${grouped(parts(paise).rupees)}${parts(paise).odd}`,
  grouped: (paise) => `\u20b9 ${grouped(parts(paise).rupees)}.${parts(paise).cents}`,
  plain: (paise) => `\u20b9${parts(paise).rupees}.${parts(paise).cents}`,
  slash: (paise) => `Rs. ${grouped(parts(paise).rupees)}${parts(paise).odd || '/-'}`,
  inr: (paise) => `INR ${grouped(parts(paise).rupees)}${parts(paise).odd}`,
  split: (paise) => `${grouped(parts(paise).rupees)}${parts(paise).odd}`,
};
const MINUS: Readonly<Record<PriceShape, string>> = {
  symbol: '\u2212',
  grouped: '- ',
  plain: '-',
  slash: '- ',
  inr: '(-) ',
  split: '\u2212 ',
};

/** The digits a script writes back into a price that is already on the page. */
export const figures = (shape: PriceShape, paise: number) => WRITE[shape](paise);

export const price = (shape: PriceShape, paise: number, attrs: Readonly<Record<string, string>> = {}): El => {
  const body: Nested[] =
    shape === 'split'
      ? [h('span', { class: 'cur' }, '\u20b9'), h('span', { class: 'num' }, figures(shape, paise))]
      : [figures(shape, paise)];
  const { class: extra, ...rest } = attrs;
  return h('span', { class: extra ? `price ${extra}` : 'price', ...rest }, paise < 0 && MINUS[shape], body);
};

/** Turns "Delivery {4900} on every order" into words with the amount written the way this shop does. */
export const rich = (shape: PriceShape, text: string): Nested[] =>
  text.split(/\{(\d+)\}/).map((piece, index) => (index % 2 === 1 ? price(shape, Number(piece)) : piece));
