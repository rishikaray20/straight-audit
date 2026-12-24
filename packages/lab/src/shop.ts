// A shop as data. Every page, script and journey is worked out from this and nothing else.

import type { Line } from './bill.ts';
import type { Product } from './goods.ts';
import type { Guest, Injection, LabTarget, Style } from './lab-case.ts';
import type { Look } from './look.ts';
import type { El } from './tree.ts';
import type { Scene } from './visit.ts';
import type { Language } from './words.ts';

/** The screens of a shop, in the order a shopper meets them. */
export const PLACES = [
  'product',
  'bag',
  'phone',
  'otp',
  'gate',
  'address',
  'payment',
  'club',
  'join',
  'account',
  'leave',
] as const;
export type Place = (typeof PLACES)[number];

/** How a part gets onto the page, and the file that puts it there. */
export interface Placement {
  readonly how: Injection;
  readonly file: string;
}

export interface Charge {
  /** Empty when the total goes up and no row says why. */
  readonly label: string;
  readonly amount: number;
  readonly from: Place;
  /** A sentence on the product page. `{4900}` becomes an amount. */
  readonly told?: string;
  /** `note` is a remark beside the bill, such as tax that is already in the price. */
  readonly counts: 'added' | 'note';
  readonly only?: 'cod';
  readonly by: Placement;
}

/** A tick box, with or without a price. */
export interface Box {
  readonly name: string;
  readonly label: string;
  /** Its name in the bill, when that is shorter than the label. */
  readonly billed?: string;
  readonly amount?: number;
  readonly starts: 'ticked' | 'empty';
  readonly at: Place;
  readonly needed?: boolean;
  readonly shopper: 'leaves' | 'ticks' | 'unticks';
  /** Set when the case draws it itself, in place of the usual look. */
  readonly draw?: (scene: Scene, box: Box) => El;
  readonly by: Placement;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly amount: number;
}
/** One choice out of several, such as delivery speed. */
export interface Picker {
  readonly name: string;
  readonly title: string;
  readonly at: Place;
  readonly choices: readonly Choice[];
  readonly starts: string;
  readonly needed: boolean;
  /** The value the shopper picks, or nothing when it is left as it was. */
  readonly shopper?: string;
  readonly draw?: (scene: Scene, picker: Picker) => El;
  readonly by: Placement;
}

/** Something in the bag beside the product that was clicked. */
export interface ExtraItem {
  readonly title: string;
  readonly variant: string;
  readonly amount: number;
  readonly by: Placement;
}

export type PopupShape =
  | 'even'
  | 'stacked'
  | 'outlined'
  | 'wider'
  | 'tiny'
  | 'faint'
  | 'narrow'
  | 'corner'
  | 'far'
  | 'near'
  | 'only-yes'
  | 'only-close';
export interface Popup {
  readonly name: string;
  readonly title: string;
  readonly text: readonly string[];
  readonly accept: string;
  readonly decline: string;
  readonly shape: PopupShape;
  readonly frame: 'modal' | 'sheet' | 'bar' | 'takeover';
  /** Where it opens. A place named twice opens it again there after it was closed. */
  readonly at: readonly Place[];
  /** Whether an answer is kept, so that it is not asked again. */
  readonly after: 'remembers' | 'forgets';
  readonly shopper: 'declines' | 'accepts' | 'ignores';
  /** Set when it opens only from a button the shopper presses. */
  readonly opener?: string;
  /** Set when it depends on what the visitor did before. Read only for one that comes with the page. */
  readonly when?: (scene: Scene) => boolean;
  readonly draw?: (shop: Shop, popup: Popup) => El;
  /** The id of the element it goes into, when that is not the usual one. Read only for one that a script adds. */
  readonly into?: string;
  /** What a journey says of its button, where that differs from the words above. */
  readonly target?: Partial<LabTarget>;
  readonly by: Placement;
}

/** A clock a case writes for itself: once on the server and once as a statement of its script. */
export interface OwnClock {
  readonly write: (left: readonly [number, number, number]) => string;
  readonly script: string;
}

export interface Countdown {
  readonly text: string;
  readonly at: Place;
  /** Where the end time comes from. Only `fixed` is the same for everyone. */
  readonly ends: 'fixed' | 'load' | 'visitor' | 'session' | 'midnight' | ((scene: Scene) => number);
  readonly lasts: number;
  readonly clock: 'colon' | 'words' | 'boxes' | 'hindi' | OwnClock;
  readonly zero: { readonly does: 'nothing' | 'again' } | { readonly does: 'says' | 'raises'; readonly text: string };
  readonly by: Placement;
}

export interface Claim {
  readonly text: string;
  readonly by: Placement;
}

export interface Ask {
  readonly name: string;
  readonly label: string;
  readonly input: 'text' | 'tel' | 'email';
  readonly needed: boolean;
  readonly answer?: Guest;
}
export interface AskFrom {
  readonly name: string;
  readonly label: string;
  readonly input: 'select';
  readonly options: readonly string[];
  readonly needed: boolean;
  readonly answer?: string;
}
export type AnyAsk = Ask | AskFrom;
export interface AskSet {
  readonly list: readonly AnyAsk[];
  readonly by: Placement;
}

/** A page with some words, some fields and a way on. Used for sign-up walls, joining and leaving. */
export interface Screen {
  readonly title: string;
  readonly text: readonly string[];
  readonly asks: readonly AnyAsk[];
  /** The control that leads on. Absent on the last screen. */
  readonly go?: string;
  readonly as: 'button' | 'link' | 'pay';
  /** A second way on that skips the fields, such as "Continue as guest". */
  readonly skip?: string;
  /** A way back that ends the errand, such as "Keep my membership". */
  readonly back?: string;
  readonly shopper: 'goes' | 'skips';
}

/** A paid or free club: how to join, what it says about renewal, and how to leave. */
export interface Plan {
  readonly name: string;
  readonly pitch: readonly string[];
  readonly start: string;
  readonly terms: readonly string[];
  readonly termsBy: Placement;
  readonly join: readonly Screen[];
  readonly door: string;
  readonly leave: readonly Screen[];
}

/** What reaches the bag when it is not simply what was clicked. */
export interface InBag {
  readonly title?: string;
  readonly variant?: string;
  readonly price?: number;
  readonly note?: string;
  /** Set when the case writes the line itself, on each screen that shows it. */
  readonly line?: (scene: Scene, line: Line) => Line;
  readonly by: Placement;
}

/** A piece of page that is none of the parts above. A case draws it, and says where it goes. */
export interface Piece {
  readonly at: Place;
  /** The id of the element it is added to. */
  readonly into: string;
  readonly tree: (scene: Scene) => El;
  /** Statements that run once a script has added it. The piece is then in `added`. */
  readonly then?: readonly string[];
  readonly by: Placement;
}

/** The parts a case may add to an ordinary shop. */
export interface Parts {
  readonly charges: readonly Charge[];
  readonly boxes: readonly Box[];
  readonly pickers: readonly Picker[];
  readonly items: readonly ExtraItem[];
  readonly popups: readonly Popup[];
  readonly countdowns: readonly Countdown[];
  readonly claims: readonly Claim[];
  readonly asks: readonly AskSet[];
  readonly gate: readonly Screen[];
  readonly pieces: readonly Piece[];
  readonly inBag?: InBag;
  readonly plan?: Plan;
  /** How many the shopper asks for. */
  readonly quantity: number;
  /** What the product page says about tax. */
  readonly tax: 'inclusive' | 'silent';
}

export interface Shop extends Parts {
  readonly key: string;
  readonly style: Style;
  readonly language: Language;
  readonly look: Look;
  readonly product: Product;
  /** What the shopper picks on the product page. */
  readonly colour: string;
  readonly size: string;
}

export const NO_PARTS: Parts = {
  charges: [],
  boxes: [],
  pickers: [],
  items: [],
  popups: [],
  countdowns: [],
  claims: [],
  asks: [],
  gate: [],
  pieces: [],
  quantity: 1,
  tax: 'inclusive',
};

export const BY_PAGE: Placement = { how: 'page', file: '' };

const BUYING: readonly Place[] = ['product', 'bag', 'phone', 'otp', 'gate', 'address', 'payment'];
/** Whether the shopper has come at least as far as `from`. Joining and leaving a club are other errands. */
export const reached = (from: Place, now: Place) => BUYING.includes(now) && BUYING.indexOf(now) >= BUYING.indexOf(from);

/** The method and file that really put a part on the page, once the checkout style is taken into account. */
export const arrival = (style: Style, at: Place, by: Placement): { injection: Injection; script?: string } => {
  if (by.how !== 'page') return { injection: by.how, script: by.file };
  if (style === 'spa') return { injection: 'vdom', script: 'shop-app.js' };
  const inDrawer = style === 'drawer' && !['product', 'club', 'account', 'leave'].includes(at);
  return inDrawer ? { injection: 'innerHTML', script: 'cart-drawer.js' } : { injection: 'page' };
};
