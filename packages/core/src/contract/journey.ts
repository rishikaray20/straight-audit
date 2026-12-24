// What was seen. An observation holds facts only: what each fact means (is this row a fee, does the
// bill add up) is worked out by the ledger and the detectors, so a check can work it out again.
import {
  bool,
  decimal,
  exactly,
  type Infer,
  integer,
  list,
  matching,
  nullable,
  object,
  oneOf,
  optional,
  tagged,
  text,
} from './schema.ts';

export type Paise = number & { readonly __paise: unique symbol };
/** An observation ("o3"), something inside one ("o3.r2"), or a timer reading ("t4"). */
export type Ref = string;

export const paise = () => integer<Paise>('a whole number of paise');
const instant = () => matching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, 'a UTC time with milliseconds');
const partId = (letter: string) => matching(new RegExp(`^o\\d+\\.${letter}\\d+$`), `an id like o1.${letter}1`);
export const HASH = /^[0-9a-f]{64}$/;
export const hash = () => matching(HASH, 'a SHA-256 in lower-case hex');

export const rect = object({ x: integer(), y: integer(), w: integer(), h: integer() });
export type Rect = Infer<typeof rect>;

const scriptRef = object({
  /** Origin and path only. Queries can carry tokens, so they are dropped before this is built. */
  url: text(),
  name: text(120),
  library: bool(),
});
export type ScriptRef = Infer<typeof scriptRef>;

/** Who put an element on the page. `page` means it was in the HTML the server sent. */
export const origin = tagged('from', {
  script: object({ from: exactly('script'), chain: list(scriptRef, 12), block: optional(text(200)) }),
  page: object({ from: exactly('page'), block: optional(text(200)) }),
  unknown: object({ from: exactly('unknown'), why: oneOf('hook-missing', 'frame-closed', 'no-stack') }),
});
export type Origin = Infer<typeof origin>;

export const STAGES = [
  'product',
  'cart',
  'address',
  'otp',
  'payment',
  'subscribe',
  'account',
  'cancel',
  'done',
  'other',
] as const;
export type Stage = (typeof STAGES)[number];

export const REGIONS = ['product', 'cart-line', 'summary', 'option', 'dialog', 'other'] as const;

const priceRow = object({
  id: partId('r'),
  /** The words beside the amount, never the amount itself. */
  label: text(200),
  /** The amount exactly as shown, for example "Rs. 1,299/-". */
  shown: text(60),
  /** Always positive or zero. `minus` says whether the page showed it as a reduction. */
  amount: paise(),
  minus: bool(),
  /** Set when the page says FREE instead of an amount. */
  free: optional(bool()),
  struck: bool(),
  region: oneOf(...REGIONS),
  /** Rows of one bill share a group, so two bills on a page are never added together. */
  group: text(40),
  /** 0 is ordinary text; larger means heavier or bigger than its neighbours, as totals usually are. */
  emphasis: integer(),
  quantity: optional(integer()),
  rect,
  origin,
});
export type PriceRow = Infer<typeof priceRow>;

const control = object({
  id: partId('c'),
  text: text(300),
  kind: oneOf('accept', 'decline', 'close', 'pay', 'next', 'checkbox', 'radio', 'link', 'other'),
  /** Controls that answer the same question share a group: a dialog id or a form section. */
  group: text(40),
  checked: optional(bool()),
  /** True once the shopper has changed it during this journey. */
  touched: optional(bool()),
  /** The price named in the control's own label, when there is one. */
  amount: optional(paise()),
  rect,
  fontPx: decimal(),
  /** Contrast ratio of text against what is behind it, 1 to 21. Null over a picture, where it cannot be measured. */
  contrast: nullable(decimal()),
  /** True when it could be seen without scrolling at the time. */
  inView: bool(),
  origin,
});
export type Control = Infer<typeof control>;

const timer = object({ id: partId('t'), text: text(200), remainingMs: integer(), origin });
export type Timer = Infer<typeof timer>;

/** A sentence that presses the shopper to hurry or follow others. */
const claim = object({
  id: partId('m'),
  kind: oneOf('stock', 'viewers', 'popularity', 'sale'),
  text: text(300),
  origin,
});
export type Claim = Infer<typeof claim>;

const dialog = object({
  id: partId('d'),
  /** The same request has the same key each time it is shown, whatever its id. */
  key: text(80),
  text: text(),
  asks: oneOf('signup', 'app', 'notifications', 'cookies', 'offer', 'upsell', 'login', 'other'),
  controls: list(partId('c'), 20),
  blocking: bool(),
  rect,
  origin,
});
export type Dialog = Infer<typeof dialog>;

const cartItem = object({
  id: partId('i'),
  title: text(300),
  variant: optional(text(200)),
  quantity: integer(),
  unit: optional(paise()),
  line: optional(paise()),
  origin,
});
export type CartItem = Infer<typeof cartItem>;

/** A form field: what it asks for, never what was typed. */
const field = object({
  id: partId('f'),
  label: text(200),
  asks: oneOf(
    'name',
    'phone',
    'email',
    'address',
    'pincode',
    'otp',
    'card',
    'upi',
    'birthday',
    'government-id',
    'password',
    'coupon',
    'other',
  ),
  required: bool(),
  origin,
});
export type Field = Infer<typeof field>;

/** Page text that changes how something else should be read. */
const notice = object({
  id: partId('n'),
  kind: oneOf(
    'delivery-later',
    'tax-later',
    'fee-notice',
    'recurring',
    'renewal',
    'trial',
    'cancel-help',
    'sponsored',
    'out-of-stock',
    'marketplace-seller',
  ),
  text: text(300),
  amount: optional(paise()),
  origin,
});
export type Notice = Infer<typeof notice>;

/** What the shopper was looking at on a product page. */
const offer = object({
  title: text(300),
  variant: optional(text(200)),
  price: paise(),
  /** From JSON-LD, when present. The visible price wins when they differ. */
  structured: optional(paise()),
  mrp: optional(paise()),
  inStock: bool(),
});
export type Offer = Infer<typeof offer>;

/** What stands for itself in a page: a frame, or a part whose inside the browser keeps closed. */
const frameNote = object({
  origin: text(200),
  rect,
  /** The share of the window it fills once it is scrolled to, 0 to 100. */
  covers: integer(),
  readable: bool(),
});
export type FrameNote = Infer<typeof frameNote>;

/** Wherever it stands: a payment form below the fold is as unread as one at the top. */
export const shareOfWindow = ({ w, h }: Pick<Rect, 'w' | 'h'>, view: Pick<Rect, 'w' | 'h'>): number =>
  Math.round((100 * Math.min(w, view.w) * Math.min(h, view.h)) / Math.max(1, view.w * view.h));

export const target = object({ role: text(40), name: text(200), text: text(200), css: text(400) });
export type Target = Infer<typeof target>;

const shopperAction = object({
  id: partId('a'),
  at: instant(),
  did: oneOf('click', 'choose', 'untick', 'type', 'dismiss', 'navigate', 'back'),
  target,
  /** The dialog, control or price row the action was aimed at, by its text, when known. */
  about: optional(text(300)),
});
export type ShopperAction = Infer<typeof shopperAction>;

export const shotRef = object({
  id: matching(/^s\d+$/, 'an id like s1'),
  hash: hash(),
  w: integer(),
  h: integer(),
  /** Image pixels per CSS pixel, so a measurement can be drawn in the right place. */
  scale: decimal(),
  painted: list(rect),
});
export type ShotRef = Infer<typeof shotRef>;

export const COLLECTORS = [
  'rows',
  'controls',
  'timers',
  'claims',
  'dialogs',
  'items',
  'fields',
  'notices',
  'frames',
] as const;
export type CollectorId = (typeof COLLECTORS)[number];

export const observation = object({
  id: matching(/^o\d+$/, 'an id like o1'),
  /** 0, 1, 2 and so on with no gaps. A gap means something is missing from the recording. */
  seq: integer(),
  at: instant(),
  host: oneOf('extension', 'runner', 'demo'),
  /** Changes with every fresh visit, so readings from different visits can be compared. */
  visit: text(40),
  site: text(200),
  path: text(400),
  title: text(300),
  stage: oneOf(...STAGES),
  viewport: object({ w: integer(), h: integer() }),
  offer: optional(offer),
  rows: list(priceRow),
  controls: list(control),
  timers: list(timer),
  claims: list(claim),
  dialogs: list(dialog),
  items: list(cartItem),
  fields: list(field),
  notices: list(notice),
  frames: list(frameNote),
  /** What the shopper did after the previous observation and before this one. */
  actions: list(shopperAction),
  /** The collectors that finished. One that is missing here did not look. */
  ran: list(oneOf(...COLLECTORS)),
  shot: optional(shotRef),
});
export type Observation = Infer<typeof observation>;

/** One look at a countdown under a known browser clock. */
export const timerReading = object({
  id: matching(/^t\d+$/, 'an id like t1'),
  /** The same countdown has the same key in every reading. */
  timer: text(200),
  path: text(400),
  condition: oneOf('first-visit', 'fresh-profile', 'reload', 'clock-forward', 'past-zero', 'another-day'),
  visit: text(40),
  /** The browser's clock when it was read. */
  seenAt: instant(),
  /** How far the browser's clock had been moved from real time. */
  shiftMs: integer(),
  /** Null when the countdown was no longer shown. */
  remainingMs: nullable(integer()),
  text: text(200),
  price: optional(paise()),
  origin,
});
export type TimerReading = Infer<typeof timerReading>;

export const PURPOSES = ['purchase', 'subscribe', 'cancel'] as const;
export const OBSERVATION_LIMIT = 60;

export const journey = object({
  schema: exactly(1),
  id: matching(/^j[0-9a-z-]{1,60}$/, 'a journey id'),
  purpose: oneOf(...PURPOSES),
  site: text(200),
  startedAt: instant(),
  /** Null while recording. Once finished, the number of observations that were stored. */
  finished: nullable(object({ at: instant(), observations: integer() })),
  observations: list(observation, OBSERVATION_LIMIT),
  timerReadings: list(timerReading),
});
export type Journey = Infer<typeof journey>;

/** What a person said about a pattern the tool cannot settle. Shown as answered, never as tested. */
export const answer = object({ pattern: text(40), text: text(), at: instant() });
export type Answer = Infer<typeof answer>;
