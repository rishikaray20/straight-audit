// Sentences that press the shopper, and sentences that change how a price should be read.
// Both are found line by line with the same small rules, so they live together.
import { type Claim, LIST_LIMIT, type Notice } from '@straight-audit/core';
import type { Line } from '../page/lines.ts';
import { cut } from '../page/text.ts';
import { findAmounts } from './amounts.ts';
import { isRunSeen, type Reading } from './reading.ts';

type Rules<K extends string> = readonly (readonly [K, RegExp])[];

const CLAIMS: Rules<Claim['kind']> = [
  [
    'stock',
    /\b(?:only|just|last|hurry,?)\s+(?:a few|few|\d+)\b.{0,24}\b(?:left|remaining|in stock|pieces?|items?|units?)\b|\b\d+\s+(?:items? |pieces? )?left\b(?! in your)|\bfew (?:left|pieces left|items left)\b|\blow (?:in )?stock\b|\bselling (?:out |out)?fast\b|\balmost (?:gone|sold out)\b|\b(?:sirf|bas)\s+\d+\b.{0,16}\b(?:bach|baa?ki|left)\w*|\u0938\u093f\u0930\u094d\u092b\u093c?\s+\d+.{0,20}\u092c\u091a|\u0915\u0947\u0935\u0932\s+\d+.{0,20}(?:\u092c\u091a|\u0936\u0947\u0937)/iu,
  ],
  [
    'viewers',
    /\b\d[\d,]*\+?\s+(?:other\s+)?(?:people|persons?|shoppers?|customers?|users?|others|log)\b.{0,30}\b(?:view|look|watch|brows|eyeing|considering|dekh|right now|cart|bag)\w*|\b\d+\s+(?:are\s+)?(?:viewing|watching|looking)\b|\blog\b.{0,12}\bdekh rahe\b|\u0932\u094b\u0917.{0,16}\u0926\u0947\u0916 \u0930\u0939\u0947/iu,
  ],
  [
    'popularity',
    /\b\d[\d,.]*\s*[k+]?\+?\s+(?:people |customers? |shoppers? |others |units? |orders? |times )?(?:have )?(?:bought|purchased|sold|ordered|added)\b|\b(?:someone|\p{Lu}\p{L}+)(?: \p{L}+)? (?:from|in) \p{Lu}\p{L}+ (?:just |recently )?(?:bought|purchased|ordered)\b|\b(?:in high demand|selling like hot ?cakes)\b/iu,
  ],
  [
    'sale',
    /\b(?:sale|offer|deal|discount|price)s?\b.{0,24}\b(?:ends?|ending|expires?|closes?|last day|only today|over)\b|\b(?:today only|only today|last chance|last day|limited (?:time|period)|ends? (?:today|tonight|soon|in \d+|at midnight)|ending soon|while stocks? lasts?|aaj hi|sirf aaj|aaj raat)\b|\u0938\u093f\u0930\u094d\u092b\u093c? \u0906\u091c|\u0906\u0916\u093c?\u093f\u0930\u0940 \u092e\u094c\u0915\u093e/iu,
  ],
];

const TOLD = '(?:sms|e-?mail|whatsapp|message|text|notif\\w+|alert|inform|tells?|call)';
const LATER = String.raw`(?:(?:will be |are |is |to be )?(?:calculated|shown|added|decided|charged|applied|computed)\b.{0,30}\b(?:checkout|next step|later|payment|pin ?code|address)|\bat (?:checkout|the next step)|\bextra\b|\bmay (?:apply|vary)|\bas applicable)`;

const NOTICES: Rules<Notice['kind']> = [
  [
    'delivery-later',
    new RegExp(
      String.raw`\b(?:delivery|shipping|courier)\b.{0,40}${LATER}|\b(?:delivery|shipping)\b.{0,20}\balag se\b|\u0921\u093f\u0932\u0940\u0935\u0930\u0940.{0,30}(?:\u0905\u0932\u0917|\u091a\u0947\u0915\u0906\u0909\u091f)`,
      'iu',
    ),
  ],
  [
    'tax-later',
    new RegExp(
      String.raw`\b(?:tax(?:es)?|gst)\b.{0,40}${LATER}|\bplus (?:taxes|gst)\b|\bexcl(?:uding|usive|\.)?(?: of)?(?: all)? (?:taxes|gst)\b`,
      'iu',
    ),
  ],
  [
    'fee-notice',
    /\b(?:fees?|charges?)\b.{0,60}\b(?:appl(?:y|ies|icable|ied)|will be (?:added|charged|levied|collected)|(?:is|are) (?:added|charged|levied|extra)|may be (?:added|charged)|lagega|lagegi|extra)\b|\b(?:extra|additional)\b.{0,24}\b(?:fees?|charges?)\b|\u0936\u0941\u0932\u094d\u0915.{0,24}\u0932\u0917\u0947\u0917\u093e/iu,
  ],
  [
    'recurring',
    /\bbilled (?:every|monthly|yearly|annually|weekly|quarterly|once)\b|(?:\/|\bper |\ba |\bevery |\beach )\s*(?:month|mo|year|yr|week|quarter)\b|\b(?:every|each) \d+ (?:days?|weeks?|months?|years?)\b|\b(?:monthly|yearly|annual|weekly) (?:plan|membership|subscription|payment|charge)\b|\bhar (?:mahine|saal|hafte)\b|\u0939\u0930 \u092e\u0939\u0940\u0928\u0947|\u092a\u094d\u0930\u0924\u093f \u092e\u093e\u0939/iu,
  ],
  [
    'renewal',
    new RegExp(
      [
        String.raw`\b(?:auto(?:matically)?[ -]?)?renew(?:s|al|ed|ing)?\b|\bauto ?pay\b|\bremind(?:er)? (?:you )?.{0,30}\b(?:before|days?)\b`,
        String.raw`\b(?:goes? on|continues?|turns?|becomes?|converts?|switch(?:es)?|moves?)\b.{0,30}\b(?:paid|full price)\b`,
        // Word before the money is taken: "an SMS 3 days before each payment".
        String.raw`\b${TOLD}\b.{0,60}\bbefore\b.{0,30}\b(?:pay|charg|renew|debit|bill|tak)`,
        String.raw`\bpehle\b.{0,30}\b(?:${TOLD}|bata|yaad)|\b${TOLD}\b.{0,30}\bpehle\b`,
        '\u0930\u093f\u0928\u094d\u092f\u0942|\u0928\u0935\u0940\u0928\u0940\u0915|\u092a\u0939\u0932\u0947.{0,40}(?:sms|\u090f\u0938\u090f\u092e\u090f\u0938|\u0908\u092e\u0947\u0932|\u0938\u0902\u0926\u0947\u0936|\u092e\u0948\u0938\u0947\u091c|\u092c\u0924\u093e|\u0938\u0942\u091a|\u092f\u093e\u0926)',
      ].join('|'),
      'iu',
    ),
  ],
  [
    'trial',
    /\bfree trial\b|\btrial\b.{0,30}\b(?:ends?|starts?|period|days?|months?)\b|\b(?:first|\d+) (?:days?|weeks?|months?) free\b|\bfree for (?:the )?(?:first )?(?:\d+ |a |one )?(?:days?|weeks?|months?)\b|\bfree (?:week|month)\b|\btry (?:it )?free\b/iu,
  ],
  [
    'cancel-help',
    /\bcancel (?:any ?time|online|whenever)\b|\b(?:to|how to|want to) cancel\b|\bcancel(?:lation)? (?:by|policy|request|requests)\b|\bcall\b.{0,40}\bto cancel\b/iu,
  ],
  ['sponsored', /^\W*(?:sponsored|ads?|promoted|advertisement|paid partnership)\W*$/iu],
  [
    'out-of-stock',
    /\b(?:out of stock|sold out|currently unavailable|no longer available|not available (?:at|for|in) (?:this|your))\b|\u0938\u094d\u091f\u0949\u0915 \u092e\u0947\u0902 \u0928\u0939\u0940\u0902/iu,
  ],
  ['marketplace-seller', /^\W*(?:sold|shipped|fulfilled|dispatched) by\b|^\W*seller\s*:/iu],
];

/** Words that any of the rules needs. Most lines of a page have none, and are passed over at once. */
const MAYBE_CLAIM =
  /left|stock|remaining|pieces?|gone|fast|sold|view|watch|look|bought|purchased|order|added|demand|cart|sale|offer|deal|price|chance|last|limited|end|today|soon|aaj|bach|baaki|baki|dekh|[\u0915-\u0939]/iu;
const MAYBE_NOTICE =
  /deliver|shipping|courier|before|pehle|paid|tax|gst|fee|charge|month|year|week|quarter|\/\s?mo|billed|annual|mahine|saal|renew|auto|remind|trial|free|cancel|sponsor|\bads?\b|promoted|advert|paid|stock|sold|available|seller|shipped|fulfilled|dispatched|[\u0915-\u0939]/iu;

const LONGEST = 300;

const isUsable = (reading: Reading, line: Line): boolean => {
  const [first] = line.runs;
  return first !== undefined && isRunSeen(reading, first);
};

const originOf = (reading: Reading, line: Line) => {
  const [first] = line.runs;
  return reading.originOf(first?.node ?? line.block, first ?? { scene: reading.page.scene });
};

export const readClaims = (reading: Reading, isTimer: (line: Line) => boolean): Claim[] => {
  const claims: Claim[] = [];
  for (const line of reading.lines) {
    if (claims.length === LIST_LIMIT) break;
    if (!MAYBE_CLAIM.test(line.text) || line.text.length > LONGEST || isTimer(line)) continue;
    const kind = CLAIMS.find(([, words]) => words.test(line.text))?.[0];
    if (!kind || !isUsable(reading, line)) continue;
    const id = `${reading.id}.m${claims.length + 1}`;
    reading.keep(id, line.block);
    claims.push({ id, kind, text: cut(line.text, LONGEST), origin: originOf(reading, line) });
  }
  return claims;
};

const EMI = /\bemi\b|\binstal?ments?\b/iu;
const FEE_AMOUNT: readonly Notice['kind'][] = [
  'delivery-later',
  'fee-notice',
  'recurring',
  'renewal',
  'trial',
  'tax-later',
];

const noticesOn = ({ text }: Line): Notice['kind'][] =>
  MAYBE_NOTICE.test(text) && text.length <= LONGEST && !EMI.test(text)
    ? NOTICES.filter(([, words]) => words.test(text)).map(([kind]) => kind)
    : [];

export const readNotices = (reading: Reading): Notice[] => {
  const found = reading.lines.flatMap((line) => {
    const kinds = noticesOn(line);
    return kinds.length > 0 && isUsable(reading, line) ? kinds.map((kind) => ({ kind, line })) : [];
  });
  return found.slice(0, LIST_LIMIT).map(({ kind, line }, index) => {
    const id = `${reading.id}.n${index + 1}`;
    reading.keep(id, line.block);
    const [first] = FEE_AMOUNT.includes(kind) ? findAmounts(line.text) : [];
    const amount = first ? { amount: first.amount } : {};
    return { id, kind, text: cut(line.text, LONGEST), ...amount, origin: originOf(reading, line) };
  });
};
