// The words shops use for the lines of a bill, in English, Hindi and Hinglish, and how two labels are compared.
import { remember } from '../remember.ts';

/** Lower case, one spelling for each character, no punctuation, single spaces. */
export const plain = remember((text: string): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('\u00d7', ' x ')
    .replace(/[^\p{L}\p{M}\p{N}%]+/gu, ' ')
    .trim(),
);

/** Matches whole words of plain text. `\b` cannot be used: it does not know Hindi letters. */
const words = (pattern: string, flags = 'u') => new RegExp(`(?<![^ ])(?:${pattern.normalize('NFKC')})(?![^ ])`, flags);

const TAX = 'gst|cgst|sgst|igst|utgst|vat|tax|taxes|cess|कर|करों|टैक्स|जीएसटी';
const FEE = 'fees?|charges?|surcharge|levy|shulk|kharcha|शुल्क|चार्ज|चार्जेस|खर्च';
const COD = 'cod|c o d|cash on delivery|pay on delivery|cash handling|कैश ऑन डिलीवरी';
const DELIVERY = 'delivery|shipping|freight|courier|postage|deliver by|डिलीवरी|डिलिवरी|शिपिंग';
/** A way to deliver often goes by how fast it is: "Express, 2 days", "Same day", "Jaldi, kal tak". */
const SPEED =
  'express|standard|priority|economy|regular|fast|fastest|quick|instant|overnight|same day|next day|speed post|by air|jaldi|turant|' +
  'एक्सप्रेस|स्टैंडर्ड|जल्दी|तुरंत';
const ARRIVES =
  '(?:(?:in|within|by) )?(?:\\d+ )?(?:to \\d+ )?(?:(?:working|business) )?(?:days?|hours?|hrs?|mins?|minutes?|din|ghante|today|tomorrow|aaj|kal|दिन|घंटे|आज|कल)(?: (?:mein|tak|में|तक))?(?: (?:free|muft|मुफ्त|मुफ़्त))?';
const TIP = 'tip|tips|donation|donate|charity|contribution|contribute|daan|दान|डोनेशन|टिप';
const ROUND_OFF = 'round(?:ed|ing)? ?off|rounding|rounded (?:up|down)|^round (?:up|down)$|राउंड ऑफ|राउंडिंग';
const DISCOUNT =
  'discounts?|coupon|promo|promotion|promo code|voucher|credits?|wallet|coins|points|redeemed|gift card applied|cashback|price drop|' +
  'bank offer|prepaid offer|offer applied|\\d+ ?% off|flat \\d+ off|off$|chhoot|chhut|छूट|डिस्काउंट|कूपन';
const SAVING = 'you (?:will )?saved?|you ll save|savings?|bachat|बचत';
const SERVICE =
  'platform|convenience|handling|packaging|packing|processing|gift wrap(?:ping)?|surge|suvidha|' +
  'प्लेटफॉर्म|प्लेटफ़ॉर्म|सुविधा|हैंडलिंग|पैकिंग|पैकेजिंग';
const LIST_PRICE = 'mrp|m r p|list price|original price|regular price|एमआरपी|मूल कीमत';
const TOTAL =
  'total|payable|to pay|to be paid|you (?:ll )?pay|(?:amount|balance|payment) due|final amount|pay now|^amount$|kul|bhugtan|कुल|देय|भुगतान';
const COVER = 'insurance|warranty|protection plan|बीमा';
/** The things in the bag as a whole. "Kurta ka daam" is one thing, and "saamaan ka daam" is all of them. */
const GOODS =
  'saa?maa?n|items?|products?|cheezo?n?|kapdo?n?|maal|सामान|आइटम(?:ों)?|वस्तुओं|वस्तुएं|उत्पादों?|चीज़ों|चीजों|कपड़ों|माल';
const SUM = 'kul|total|daam|dam|mol|mulya|kee?mat|rakam|rashi|jod|कुल|योग|जोड़|दाम|मूल्य|कीमत|क़ीमत|राशि|रकम';

export const WORDS = {
  tax: words(TAX),
  taxFirst: words(`^(?:(?:total|estimated|est|applicable|government|govt|add|\\d+ ?%) )*(?:${TAX})`),
  included: words('incl|included|includes|including|inclusive|already in|shamil|sahit|शामिल|सहित'),
  notIncluded: words('excl|excluded|excludes|excluding|exclusive|plus|alag|अलग|अतिरिक्त'),
  fee: words(`${FEE}|${SERVICE}|cost`),
  feeLast: words(`(?:${FEE})$`),
  cod: words(COD),
  codPicked: words(`${COD}|pay cash|cash`),
  delivery: words(`${DELIVERY}|^(?:${SPEED})(?: ${ARRIVES})?$`),
  tip: words(TIP),
  roundOff: words(ROUND_OFF),
  discount: words(DISCOUNT),
  discountFirst: words(`^(?:${DISCOUNT})`),
  discountLast: words(`(?:${DISCOUNT})$`),
  saving: words(SAVING),
  subtotal: words(
    `sub ?total|(?:items?(?: s)?|product|goods|merchandise) (?:total|value|amount|price)|(?:total|bag|cart) (?:${LIST_PRICE}|product price)|` +
      `(?:${LIST_PRICE}) total|(?:total|amount|price) before .*|(?:order|cart|bag|basket) (?:value|amount)|taxable (?:value|amount)|` +
      '^(?:(?:selling|base|sale|special|offer|deal|our|your|net) )?price(?: \\d+.*)?$|^(?:\\d+ )?items?(?: \\d+)?$|' +
      `(?:${GOODS}) (?:ka|ki|ke|का|की|के) (?:(?:kul|कुल) )?(?:${SUM})|(?:kul|कुल) (?:${LIST_PRICE}|${GOODS}|मूल्य)|` +
      'up yog|उप ?योग|उप कुल|^(?:मूल्य|कीमत)(?: \\d+.*)?$',
  ),
  cover: words(COVER),
  fromTo: words('before|after'),
  sellingPrice: words('^(?:discount(?:ed)?|offer|special|sale|deal|selling|our|your|net) price$'),
  listPrice: words(LIST_PRICE),
  payable: words(
    'grand total|total payable|payable (?:amount|total)|(?:amount|net|order|balance) payable|^payable(?: now)?$|to pay|to be paid|you (?:ll )?pay|' +
      '(?:amount|balance|payment|total) due|final (?:amount|total|price)|net (?:amount|total)|कुल (?:देय|भुगतान).*|देय राशि|dena hai|देना है',
  ),
  total: words(TOTAL),
  sum: words('total|payable|कुल'),
  /** Often the sum of the lines so far, so it is the total only when nothing better is on the bill. */
  bagTotal: words('(?:bag|cart|basket) total|pay now|^amount$'),
  quantity: words('^(?:qty|quantity|unit price|per (?:piece|unit|item)|each)(?: .*)?|^\\d+ ?x(?: \\d+)?$|मात्रा'),
  instalment: words('emi|instalments?|installments?|per month|pay later'),
} as const;

const FILLER =
  'amount|value|price|order|bill|grand|net|final|estimated|est|your|overall|invoice|new|current|items?|products?|goods|' +
  'inr|rs|due|cost|after|before|for|of|on|in|the|and|a|all|with|only|now|small|bag|cart|basket|total|government|govt|' +
  'applied|applicable|ka|ki|ke|rashi|rakam|daam|dam|kee?mat|mulya|jod|yog|राशि|रकम|दाम|कीमत|मूल्य|जोड़|योग|का|की|के|आपकी|aapki|आइटम|dena|hai|aapko|आपको|देना|है|pay|paid|payment|balance|be|you|ll|kharcha|partner|secure|express|standard|service|extra|other|' +
  '\\d+ ?%?|x';
const KNOWN = words(
  [TAX, FEE, COD, DELIVERY, TIP, ROUND_OFF, DISCOUNT, SAVING, SERVICE, LIST_PRICE, TOTAL, 'sub ?total', FILLER].join(
    '|',
  ),
  'gu',
);
const INCLUSION = words(
  'incl|included|includes|including|inclusive|excl|excluding|exclusive|shamil|sahit|शामिल|सहित',
  'gu',
);

/** True when a label is made only of bill words, so "Total" is but "Total Fitness band" is not. */
export const isBillWording = (label: string): boolean =>
  plain(label).replace(INCLUSION, ' ').replace(KNOWN, ' ').trim() === '';

const QUANTITY_SUFFIX = words('x ?\\d+|\\d+ ?x|(?:qty|quantity|मात्रा) ?\\d+|\\d+ (?:pcs?|pieces?|nos?|units?)', 'gu');

/** A label without its quantity, so "Kurta x 2" and "kurta (2)" are the same words. */
export const withoutQuantity = remember((label: string): string =>
  plain(label.replace(/\(\s*(?:x|\u00d7)?\s*\d+\s*\)/giu, ' '))
    .replace(QUANTITY_SUFFIX, ' ')
    .replace(/ +/g, ' ')
    .trim(),
);

const EMPTY = words(
  'add|to|the|a|an|my|your|of|for|with|and|in|this|it|bag|cart|basket|buy|now|yes|please|i|want|select|choose|option|' +
    'include|get|me|rs|inr|just|only|mein|ko|ka|ki|ke|karo|karein|kharidein|jodo|jodein|haan|हाँ|हां|जोड़ें|खरीदें|में|का|की|के',
);

/** The words that carry meaning. Numbers and shop verbs are left out. */
export const tokensOf = remember(
  (text: string): ReadonlySet<string> =>
    new Set(
      plain(text)
        .split(' ')
        .filter((token) => token !== '' && !/^\d+%?$/.test(token) && !EMPTY.test(token)),
    ),
);

/** True when every word of the first is in the second. No words are in nothing. */
export const isWithin = (small: ReadonlySet<string>, large: ReadonlySet<string>) =>
  small.size > 0 && [...small].every((token) => large.has(token));

/** A text with its words picked out once, because a ledger compares the same texts many times. */
export interface Phrase {
  /** Plain text, as `plain` gives it. */
  readonly words: string;
  readonly tokens: ReadonlySet<string>;
}
export const phrase = remember((text: string): Phrase => ({ words: plain(text), tokens: tokensOf(text) }));

/** How close two titles are, from 0 to 1. Zero unless one holds every word of the other. */
export const likeness = ({ tokens: one }: Phrase, { tokens: two }: Phrase): number => {
  if (!isWithin(one, two) && !isWithin(two, one)) return 0;
  return Math.min(one.size, two.size) / Math.max(one.size, two.size);
};

/** Whether text on a control or a notice speaks of the thing a label names. */
export const namesThing = ({ tokens: said }: Phrase, { tokens: wanted }: Phrase): boolean => {
  if (isWithin(wanted, said)) return true;
  // A short word on its own is more likely a size or a colour than a name.
  return isWithin(said, wanted) && [...said].some((token) => token.length > 3);
};

/** Every sum that some of the amounts can make, none included. Only the first few amounts are used. */
export const sumsOf = (amounts: readonly number[], most = 10): ReadonlySet<number> => {
  const sums = new Set<number>([0]);
  for (const amount of amounts.slice(0, most)) for (const sum of [...sums]) sums.add(sum + amount);
  return sums;
};
