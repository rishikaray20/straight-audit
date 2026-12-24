// Which step of the journey this is. What the page shows decides first; its address only when that is silent,
// because a single-page shop can keep one address from the product to the payment.
import type { Field, Stage } from '@straight-audit/core';
import type { Facts } from './facts.ts';
import { isTickable } from './handles.ts';
import { addsToBag, paysWhenPressed } from './kinds.ts';
import { leavesPlan, saysPlanSettled } from './plans.ts';
import { isSpotSeen } from './reading.ts';
import { isTotal } from './words.ts';

interface Signs {
  readonly path: string;
  /** The title of an open drawer, or else the headings of the page. */
  readonly heads: string;
  readonly asks: readonly Field['asks'][];
  readonly names: readonly string[];
  readonly choices: readonly string[];
  readonly hasBagLines: boolean;
  readonly hasTotal: boolean;
  readonly prices: number;
  readonly addButtons: number;
}

const HEADS = ' | ';
const WAYS_TO_PAY =
  /\bupi\b|\bcredit\b|\bdebit\b|\bcards?\b|\bnet ?banking\b|\bcash on delivery\b|\bpay on delivery\b|\bcod\b|\bwallets?\b|\u0915\u0948\u0936 \u0911\u0928|\u092f\u0942\u092a\u0940\u0906\u0908/iu;
/** A present may come with a card. */
const IS_PRESENT = /\b(?:gift|greeting|wrap\w*|note|message)\b/i;
const isWayToPay = (name: string) => WAYS_TO_PAY.test(name) && !IS_PRESENT.test(name);
const isAccountPath = (path: string) => /\/(?:account|profile)\b/i.test(path);
const PERSONAL: readonly Field['asks'][] = ['name', 'phone', 'email', 'address', 'pincode'];

const isOrdered = ({ heads, path }: Signs) =>
  /\border (?:is )?(?:placed|confirmed|received|successful|complete)\b|\bthank you for (?:your|the) (?:order|purchase)\b|\border ho gaya\b/iu.test(
    heads,
  ) || /thank-?you|order-?(?:confirm|success|placed)/i.test(path);

const isDone = (signs: Signs) => isOrdered(signs) || signs.heads.split(HEADS).some(saysPlanSettled);

const isPayment = ({ choices, asks, heads, path }: Signs) =>
  choices.some(isWayToPay) ||
  asks.some((field) => field === 'card' || field === 'upi') ||
  /\bpayment\b|\bhow (?:do|would) you (?:want|like) to pay\b|\bpay with\b|\bchoose how to pay\b|\u092d\u0941\u0917\u0924\u093e\u0928/iu.test(
    heads,
  ) ||
  /payment|\/pay\b/i.test(path);

const isAddress = ({ asks, heads, path }: Signs) => {
  const personal = asks.filter((field) => PERSONAL.includes(field));
  const isForm = personal.length >= 2 && personal.some((field) => field === 'address' || field === 'pincode');
  return (
    isForm ||
    /\b(?:delivery|shipping) (?:address|details)\b|\bwhere (?:should|do) we (?:send|deliver)\b|^address\b/iu.test(
      heads,
    ) ||
    /address|\/shipping|\/delivery/i.test(path)
  );
};

const isCancel = ({ heads, path, names, hasTotal, hasBagLines }: Signs) =>
  /cancel|unsubscribe/i.test(path) ||
  /\bcancel(?:ling|lation)?\b.{0,20}\b(?:subscription|membership|plan|trial)\b/iu.test(heads) ||
  names.some((name) => /\bcancel anyway\b|\bconfirm cancellation\b/iu.test(name)) ||
  (!hasTotal && !hasBagLines && !isAccountPath(path) && names.some(leavesPlan));

const isSubscribe = ({ heads, path, names }: Signs) =>
  /subscri|\/plans?\b|membership|pricing|trial/i.test(path) ||
  (/\bplans?\b|\bmembership\b|\bsubscri/iu.test(heads) &&
    names.some((name) => /\bstart\b|\bsubscribe\b|\bjoin\b|\btrial\b/iu.test(name)));

const isCart = ({ hasBagLines, hasTotal, heads, path }: Signs) =>
  /\/(?:cart|bag|basket)\b/i.test(path) ||
  /\b(?:your|my|shopping|aapka) (?:bag|cart|basket|jhola)\b|^(?:bag|cart|basket)\b|\u092c\u0948\u0917|\u0915\u093e\u0930\u094d\u091f/iu.test(
    heads,
  ) ||
  (hasBagLines && hasTotal);

const isAccount = ({ heads, path }: Signs) =>
  /\/(?:account|profile|my-|orders?|settings)/i.test(path) || /\bmy (?:account|orders|profile)\b/iu.test(heads);

const FEW_PRICES = 8;
const isProduct = ({ addButtons, path, prices, hasTotal }: Signs) =>
  /\/(?:products?|p|item|dp)\b/i.test(path) ||
  (addButtons > 0 && addButtons <= 3) ||
  (addButtons === 0 && !hasTotal && prices > 0 && prices <= FEW_PRICES);

/** Tried in this order. A code, a payment and an address are read from the page before its address is. */
const TESTS: readonly (readonly [Stage, (signs: Signs) => boolean])[] = [
  ['done', isDone],
  ['otp', ({ asks, path }) => asks.includes('otp') || /\/otp\b|\/verify\b/i.test(path)],
  ['cancel', isCancel],
  ['payment', isPayment],
  ['address', isAddress],
  // The page that lists what is paid for already, before any page that sells it.
  ['account', ({ path }) => isAccountPath(path)],
  ['subscribe', isSubscribe],
  ['cart', isCart],
  ['payment', ({ names }) => names.some(paysWhenPressed)],
  ['account', isAccount],
  ['product', isProduct],
  ['cart', ({ hasTotal }) => hasTotal],
];

const readSigns = (facts: Facts, fields: readonly Field[], path: string): Signs => {
  const { reading, names } = facts;
  const step = facts.overlays().find(({ isStep }) => isStep);
  const headings = reading.page.spots.heading
    .filter(({ tag }) => tag !== 'h3' && tag !== 'h4')
    .slice(0, 6)
    .filter((spot) => isSpotSeen(reading, spot))
    .map((spot) => names.textIn(spot));
  const handles = facts.handles();
  const entries = facts.entries();
  return {
    // A drawer over the product page is the bag, whatever the address underneath says.
    path: step ? '' : path,
    heads: step?.head ?? headings.join(HEADS),
    asks: fields.map(({ asks }) => asks),
    names: handles.map(({ name }) => name),
    choices: handles.filter(isTickable).map(({ name }) => name),
    hasBagLines: entries.some(facts.isBagLine),
    hasTotal: entries.some(({ label }) => isTotal(label)),
    prices: entries.length,
    addButtons: handles.filter(({ name }) => addsToBag(name)).length,
  };
};

export const stageOf = (facts: Facts, fields: readonly Field[], path: string): Stage => {
  const signs = readSigns(facts, fields, path);
  return TESTS.find(([, fits]) => fits(signs))?.[0] ?? 'other';
};
