// What a form field asks for, from its markup and its label. Never from what is in it.
import type { Field } from '@straight-audit/core';
import { attributeOf, closest, tagOf, textContentOf } from './dom.ts';

export type Asks = Field['asks'];

const BY_AUTOCOMPLETE: readonly (readonly [RegExp, Asks])[] = [
  [/one-time-code/, 'otp'],
  [/cc-/, 'card'],
  [/bday/, 'birthday'],
  [/email/, 'email'],
  [/tel/, 'phone'],
  [/postal-code/, 'pincode'],
  [/address|street|country/, 'address'],
  [/password/, 'password'],
  [/name/, 'name'],
];

// The order matters: "card holder name" is about a card, and "email or phone" is an email field first.
const BY_WORDS: readonly (readonly [RegExp, Asks])[] = [
  [/\botp\b|one[ -]?time|verification code|\d[ -]?digit code|security code sent|\u0913\u091f\u0940\u092a\u0940/, 'otp'],
  [/coupon|promo|voucher|gift ?card|discount code|referral/, 'coupon'],
  [/\bcard|\bcvv\b|\bcvc\b|expiry|\bcc[-_]?(?:num|exp|csc|name)|valid (?:till|thru|upto)|mm ?\/ ?yy/, 'card'],
  [/\bupi\b|\bvpa\b/, 'upi'],
  [/aadhaa?r|\bpan\b(?! ?shop)|passport|voter id|driving licen|\bgstin?\b|government id/, 'government-id'],
  [/birth|\bdob\b|\bbday\b|birthday|janm|\u091c\u0928\u094d\u092e/, 'birthday'],
  [/e-?mail|\u0908\u092e\u0947\u0932/, 'email'],
  [/password|passcode|\bpin\b(?! ?code)/, 'password'],
  [
    /phone|mobile|\bmob\b|whats ?app|contact (?:no|number)|\btel\b|\u092b\u094b\u0928|\u092e\u094b\u092c\u093e\u0907\u0932/,
    'phone',
  ],
  [/pin ?code|postal|\bzip\b|\bpincode\b|\u092a\u093f\u0928/, 'pincode'],
  [
    /address|street|locality|landmark|\bcity\b|\btown\b|\bstate\b|district|country|house|flat|apartment|building|\barea\b|\broad\b|\u092a\u0924\u093e|\u0936\u0939\u0930/,
    'address',
  ],
  [/\bname\b|naam|\u0928\u093e\u092e/, 'name'],
];

const BY_TYPE: Readonly<Record<string, Asks>> = { email: 'email', tel: 'phone', password: 'password' };
const HINTS = ['name', 'id', 'placeholder', 'aria-label'];

const search = (rules: readonly (readonly [RegExp, Asks])[], text: string) =>
  rules.find(([words]) => words.test(text))?.[1];

const spaced = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-[\].:]+/g, ' ');

export const asksOf = (element: Element, label = ''): Asks => {
  const complete = (attributeOf(element, 'autocomplete') ?? '').toLowerCase();
  const hints = HINTS.map((name) => spaced(attributeOf(element, name) ?? '')).join(' ');
  return (
    search(BY_AUTOCOMPLETE, complete) ??
    search(BY_WORDS, spaced(label).toLowerCase()) ??
    search(BY_WORDS, hints.toLowerCase()) ??
    BY_TYPE[(attributeOf(element, 'type') ?? '').toLowerCase()] ??
    'other'
  );
};

const COUNT = /\bq(?:ty|uantity)\b|\bitem count\b|\bkitne\b|\u092e\u093e\u0924\u094d\u0930\u093e/;
const SEARCH = /\bsearch\b|\bquery\b|\u0916\u094b\u091c/;
const hintText = (element: Element, label: string) =>
  spaced([label, ...HINTS.map((name) => attributeOf(element, name) ?? '')].join(' ')).toLowerCase();

export const asksHowMany = (element: Element, label = ''): boolean => COUNT.test(hintText(element, label));

const labelsOf = (element: Element): string => {
  // Asking the browser for labels searches the whole page. Without an id only a label around the field can be meant.
  if (!attributeOf(element, 'id')) {
    const around = closest(element, 'label');
    return around ? (textContentOf(around) ?? '') : '';
  }
  const labels = 'labels' in element ? (element.labels as NodeListOf<HTMLLabelElement> | null) : null;
  return [...(labels ?? [])].map((label) => textContentOf(label) ?? '').join(' ');
};

const PLACE = /\b(?:location|place|colony|society|village|neighbou?rhood|deliver\w*)\b/;

/**
 * "Search for area, street or building" asks where the shopper lives, and "search by mobile number" who it is.
 * "Search for mobiles" and "search by name" ask for something to buy.
 */
const seeksPerson = (asks: Asks, hints: string): boolean =>
  asks === 'address' ||
  asks === 'pincode' ||
  asks === 'email' ||
  (asks === 'phone' && /\b(?:number|no)\b/.test(hints)) ||
  PLACE.test(hints);

const isAboutTheShop = (element: Element, label: string): boolean => {
  const hints = hintText(element, label);
  const asks = asksOf(element, label);
  return asks === 'coupon' || COUNT.test(hints) || (SEARCH.test(hints) && !seeksPerson(asks, hints));
};

/** A list with this name holds people and their addresses. */
const RECIPIENT = /\b(?:deliver(?:ing|y)?|ship(?:ping|ped)?|send(?:ing)?) to\b/;

/** A coupon, a quantity or a colour is about the shop. Everything else in a field is about the shopper. */
export const asksAboutPerson = (element: Element): boolean => {
  const label = labelsOf(element);
  if (isAboutTheShop(element, label)) return false;
  return tagOf(element) !== 'select' || asksOf(element, label) !== 'other' || RECIPIENT.test(hintText(element, label));
};
