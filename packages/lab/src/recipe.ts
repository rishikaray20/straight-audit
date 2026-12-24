// A recipe is one planted case and its honest twin: the same shop, told apart only by what matters.
import type { GoodsId, Product } from './goods.ts';
import type { Injection, LabJourney, LabVerdict, Style, TestablePattern } from './lab-case.ts';
import type { Look } from './look.ts';
import {
  type Box,
  BY_PAGE,
  type Charge,
  type Countdown,
  type Parts,
  type Place,
  type Placement,
  type Popup,
} from './shop.ts';
import type { Language } from './words.ts';

/** What a side is made with. A seeded shop passes its own goods and amounts. */
export interface Kit {
  readonly by: Placement;
  readonly goods: Product;
  readonly colour: string;
  readonly size: string;
  readonly money: (paise: number) => number;
}

export interface Made extends Partial<Parts> {
  /** The paise at stake, when the case is about an amount. */
  readonly stake?: number;
}

export interface Side {
  readonly name: string;
  readonly make: (kit: Kit) => Made;
  /** Only when it differs from what the pattern itself says. */
  readonly verdict?: LabVerdict;
  /** Only when this side reaches the page in another way, or at another place, than the recipe says. */
  readonly how?: 'page';
  readonly at?: Place;
  readonly look?: Partial<Look>;
  readonly also?: readonly TestablePattern[];
  /** `nothing` when no single added element is at fault, such as a long way to cancel. */
  readonly source?: 'nothing';
}

export interface Recipe {
  readonly pattern: TestablePattern;
  readonly style: Style;
  readonly how: Injection;
  readonly file: string;
  readonly at: Place;
  /** Something the shop always sells, or something only this recipe has. */
  readonly goods: GoodsId | Product;
  readonly language?: Language;
  readonly look?: Partial<Look>;
  /** Only when the errands differ from what the pattern itself needs. */
  readonly purposes?: readonly LabJourney['purpose'][];
  readonly planted: Side;
  readonly honest: Side;
}

export const byOf = ({ how, file }: Recipe, side: Side): Placement =>
  side.how === 'page' || how === 'page' ? BY_PAGE : { how, file };

export const charge = (
  { by }: Kit,
  label: string,
  amount: number,
  from: Place,
  extra: Partial<Charge> = {},
): Charge => ({ label, amount, from, counts: 'added', by, ...extra });

type PopupWords = Pick<Popup, 'title' | 'text' | 'accept' | 'decline'>;
/** A plain, fair pop-up unless the case says otherwise: equal buttons, asked once, answered once. */
export const popup = ({ by }: Kit, words: PopupWords, extra: Partial<Popup> = {}): Popup => ({
  name: 'offer',
  shape: 'even',
  frame: 'modal',
  at: ['product'],
  after: 'remembers',
  shopper: 'declines',
  by,
  ...words,
  ...extra,
});

export const countdown = ({ by }: Kit, text: string, lasts: number, extra: Partial<Countdown> = {}): Countdown => ({
  text,
  lasts,
  at: 'product',
  ends: 'fixed',
  clock: 'colon',
  zero: { does: 'nothing' },
  by,
  ...extra,
});

/** A tick box that starts empty and is left alone unless the case says otherwise. */
export const box = ({ by }: Kit, name: string, label: string, extra: Partial<Box> = {}): Box => ({
  name,
  label,
  starts: 'empty',
  at: 'bag',
  shopper: 'leaves',
  by,
  ...extra,
});
