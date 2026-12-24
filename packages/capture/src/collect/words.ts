// The words that decide what a piece of text is about, in English, Hinglish and Hindi. One place, so
// that rows, controls, items and steps cannot disagree.
import { clean } from '../page/text.ts';

/** Says something about a price without naming it: "incl. of taxes", "35% off", "(2 items)", "only". */
const NOTE =
  /^[^\p{L}\p{N}]*(?:(?:save\s*)?(?:up ?to\s*)?\d+(?:\.\d+)?\s*%.*|off|only|just|each|now|at|for|per\b.*|\/\s*\p{L}+|incl\.?.*|inclusive\b.*|excl\.?.*|exclusive of\b.*|\(.*\)|approx\.?|onwards|x|\u00d7|i|=|\u0915\u0947\u0935\u0932)[^\p{L}\p{N}]*$/iu;
/** Describes the thing beside a price rather than naming it. */
const DETAIL =
  /^[^\p{L}\p{N}]*(?:(?:size|colou?r|variant|fabric|material|style|sku|code|seller)\s*(?:[:-].*|$)|size \S{1,6}|(?:qty|quantity|pack of|sold by|(?:delivery|deliver(?:ed|s)?|arrives|get it|dispatch(?:ed|es)?|ships?) (?:by|in|within|on|tomorrow|today)|estimated|expected|usually|\u0938\u093e\u0907\u091c\u093c?|\u0930\u0902\u0917|\u092e\u093e\u0924\u094d\u0930\u093e)(?![\p{L}\p{M}]).*|x{0,3}[sl]|m|\d?xl|free size|[x\u00d7]?\s*\d+\s*[x\u00d7]?)[^\p{L}\p{N}]*$/iu;
const ACTION =
  /^[^\p{L}\p{N}]*(?:remove|delete|edit|change|update|apply|applied|view|details?|know more|learn more|what(?:'|\u2019)?s this\??|why\??|more|less|hide|show|move to wish ?list|save for later|add(?! ?-?on)|hatao|hataye\w*|badlo|\u0939\u091f\u093e\u090f\u0902|\u092c\u0926\u0932\u0947\u0902)\b.{0,24}$/iu;
const TAX =
  /\b(?:tax(?:es)?|gst|cgst|sgst|igst|vat|cess)\b|(?<!\p{L})\u0915\u0930(?![\p{L}\p{M}])|\u091c\u0940\u090f\u0938\u091f\u0940/iu;

export const isNote = (text: string): boolean => !/\p{L}/u.test(text) || NOTE.test(text);
export const isDetail = (text: string): boolean => DETAIL.test(text);
export const isAction = (text: string): boolean => ACTION.test(text);
/** Words that name something: not a remark about a price, and not a button. */
export const couldName = (text: string): boolean => {
  const words = clean(text);
  return !isNote(words) && !isAction(words);
};
export const isAboutTax = (text: string): boolean => TAX.test(text);

/** The things in the bag as a whole, and a word for what they cost: "Saamaan ka daam", "Items ka total". */
const GOODS = '(?:saa?maa?n|items?|products?|cheezo?n?|kapdo?n?|maal)';
const GOODS_SUM =
  String.raw`\b${GOODS}\s+(?:ka|ki|ke)\s+(?:kul\s+)?(?:daam|dam|kul|total|mol|mulya|kee?mat|rakam|rashi|jod)\b|` +
  String.raw`\bkul\s+(?:${GOODS}|mrp|chh?oot|chhut|discount|bachat|tax)\b|\bup[\s-]yog\b`;
const HINDI_SUM =
  '(?:\u0938\u093e\u092e\u093e\u0928|\u0906\u0907\u091f\u092e(?:\u094b\u0902)?|\u0935\u0938\u094d\u0924\u0941\u0913\u0902|\u0909\u0924\u094d\u092a\u093e\u0926\u094b\u0902?|\u091a\u0940\u091c\u093c\u094b\u0902|\u091a\u0940\u091c\u094b\u0902|\u0915\u092a\u0921\u093c\u094b\u0902|\u092e\u093e\u0932) (?:\u0915\u093e|\u0915\u0940|\u0915\u0947) (?:\u0915\u0941\u0932 )?(?:\u0915\u0941\u0932|\u092f\u094b\u0917|\u091c\u094b\u0921\u093c|\u0926\u093e\u092e|\u092e\u0942\u0932\u094d\u092f|\u0915\u0940\u092e\u0924|\u0915\u093c\u0940\u092e\u0924|\u0930\u093e\u0936\u093f|\u0930\u0915\u092e)|' +
  '\u0915\u0941\u0932 (?:mrp|\u090f\u092e\u0906\u0930\u092a\u0940|\u092e\u0942\u0932\u094d\u092f|\u091b\u0942\u091f|\u092c\u091a\u0924|\u091f\u0948\u0915\u094d\u0938|\u0915\u0930|\u0938\u093e\u092e\u093e\u0928|\u0906\u0907\u091f\u092e|\u0935\u0938\u094d\u0924\u0941\u090f\u0902)(?![\\p{L}\\p{M}])|\u0909\u092a-?\\s*(?:\u092f\u094b\u0917|\u0915\u0941\u0932)';
const SUBTOTAL = new RegExp(
  String.raw`\bsub\s*-?\s*total\b|\btotal\s+(?:mrp|discount|savings?|tax(?:es)?|items?|gst|saved)\b|` +
    String.raw`\b(?:item|product|goods|merchandise)s?\s+(?:total|value|amount|cost)\b|\b(?:mrp|discount|savings?|tax)\s+total\b|` +
    String.raw`\b(?:order|bag|cart|basket)\s+value\b|${GOODS_SUM}|${HINDI_SUM}`,
  'iu',
);
const TOTAL =
  /\btotal\b|\bto pay\b|\bto be paid\b|\byou(?:'ll| will)? pay\b|\bpayable\b|\bamount due\b|\bbill amount\b|\bkul\b|\bchukan[ae]\b|\bdena hai\b|\u0915\u0941\u0932|\u0926\u0947\u092f|\u091a\u0941\u0915\u093e\u0928\u093e/iu;
/** Words of a bill that are neither the thing bought nor its total. */
const CHARGE =
  /\b(?:delivery|shipping|courier|freight|postage|handling|packing|packaging|platform|convenience|service|processing|surge|small cart|cod|cash on delivery|cash handling|fees?|charges?|shulk|tax(?:es)?|gst|cgst|sgst|igst|cess|discount|coupon|promo|offer|savings?|saved?|you save|round(?:ed|ing)?(?: ?-?off)?|tip|donat\w*|daan|chhoot|chhut|wallet|cashback|gift ?wrap\w*|insurance|protection|mrp|list price|price)\b|\u0921\u093f\u0932\u0940\u0935\u0930\u0940|\u0936\u0941\u0932\u094d\u0915|(?<!\p{L})\u0915\u0930(?![\p{L}\p{M}])|\u091b\u0942\u091f|\u0926\u093e\u0928|\u091c\u0940\u090f\u0938\u091f\u0940/iu;

/** A way to deliver often goes by how fast it is: "Express, 2 days", "Same day". */
const SPEED =
  /^[^\p{L}\p{N}]*(?:express|standard|priority|economy|regular|fast(?:est)?|quick|instant|overnight|same day|next day|speed post|by air|jaldi|turant|\u090f\u0915\u094d\u0938\u092a\u094d\u0930\u0947\u0938|\u0938\u094d\u091f\u0948\u0902\u0921\u0930\u094d\u0921|\u091c\u0932\u094d\u0926\u0940|\u0924\u0941\u0930\u0902\u0924)(?:[^\p{L}\p{N}]*$|(?:[^\p{L}\p{N}]+(?:in|within|by|to|working|business|\d+))*[^\p{L}\p{N}]+(?:days?|hours?|hrs?|mins?|minutes?|din|ghante|today|tomorrow|aaj|kal|\u0926\u093f\u0928|\u0918\u0902\u091f\u0947|\u0906\u091c|\u0915\u0932)(?![\p{L}\p{M}]))/iu;
export const isSubtotal = (label: string): boolean => SUBTOTAL.test(label);
export const isTotal = (label: string): boolean => TOTAL.test(label) && !SUBTOTAL.test(label);
export const isCharge = (label: string): boolean => CHARGE.test(label) || SPEED.test(label);
export const isBillWord = (label: string): boolean => isTotal(label) || isSubtotal(label) || isCharge(label);

/** How many there are, written down: "Qty: 2", "2 pcs", "x 1". The number may stand beside it. */
const HOW_MANY =
  /^[^\p{L}\p{N}]*(?:qty|quantity|nos|\u092e\u093e\u0924\u094d\u0930\u093e|\u0938\u0902\u0916\u094d\u092f\u093e|kitne)(?![\p{L}\p{M}])|^[^\p{L}\p{N}]*\d{1,3}\s*(?:pcs?|pieces?|nos|units?|\u0928\u0917|\u092a\u0940\u0938)(?![\p{L}\p{M}])|^\s*(?:[x\u00d7]\s*\d{1,3}|\d{1,3}\s*[x\u00d7])\s*$/iu;
export const tellsHowMany = (text: string): boolean => HOW_MANY.test(text);

/** A heading that says the page is the bag, or the list of what is being ordered. "Jute bag" does not. */
const BAG_HEAD =
  /^[^\p{L}]*(?:(?:review|view|check|see|items?|things?|in|added to|what(?:'|\u2019)s in|\d+)\s+)*(?:(?:your|my|the|shopping|aapk[aei]|mer[aei]|\u0906\u092a\u0915\u093e|\u0906\u092a\u0915\u0947|\u0906\u092a\u0915\u0940|\u092e\u0947\u0930\u093e|\u092e\u0947\u0930\u0947|\u092e\u0947\u0930\u0940)\s+)*(?:shopping\s+)?(?:bag|cart|basket|trolley|jhol[ae]|thail[ae]|order(?= *$| summary| details| ka| ki)|\u092c\u0948\u0917|\u0915\u093e\u0930\u094d\u091f|\u091d\u094b\u0932\u093e|\u091d\u094b\u0932\u0947|\u0925\u0948\u0932\u093e|\u091f\u094b\u0915\u0930\u0940|\u0911\u0930\u094d\u0921\u0930)(?:[^\p{L}]+(?:summary|details|items?|mein|me|ka|ki|ke|saa?maa?n|\u092e\u0947\u0902|\u0915\u093e|\u0915\u0940|\u0915\u0947|\u0938\u093e\u092e\u093e\u0928|\u0938\u093e\u0930|\u092c\u094d\u092f\u094b\u0930\u093e|\u0935\u093f\u0935\u0930\u0923))*[^\p{L}]*$/iu;
const LONGEST_HEAD = 60;
export const namesBag = (heading: string): boolean => heading.length <= LONGEST_HEAD && BAG_HEAD.test(heading);

/** A button that takes something the shop offers: an extra to add, a coupon to use. The thing is not bought yet. */
const OFFERS =
  /^[^\p{L}\p{N}]*(?:add|include|use|apply|redeem|upgrade|jodo|jode\w*|daalo|daa?le\w*|lagao|lagaa?ye\w*|\u091c\u094b\u0921\u093c\u0947\u0902|\u091c\u094b\u0921\u093c\u094b|\u0921\u093e\u0932\u0947\u0902|\u0921\u093e\u0932\u094b|\u0932\u0917\u093e\u090f\u0902|\u0932\u0917\u093e\u0913)(?![\p{L}\p{M}])/iu;
export const offersToAdd = (text: string): boolean => OFFERS.test(text);

/** "Free delivery above ₹999" and "EMI from ₹433" name amounts that nobody is asked to pay here. */
const ASIDE_BEFORE =
  /(?:\babove|\bover|\bbelow|\bunder|\bup ?to|\bat least|\bmin(?:imum|\.)?(?: order| cart| purchase)?(?: value)?(?: of)?|\borders? (?:of|worth)|\b(?:on|for|if) (?:an? |the |your )?orders? value|\bworth|\bspend|\bshop for|\bemi\b.*|\bcash ?back\b.*|\bwin\b.*|\bearn\b.*|\bevery|\bsave up ?to)\s*:?\s*$/iu;
const ASIDE_AFTER =
  /^\s*(?:and above|or more|or above|\+|se (?:upar|zyada|kam)|cash ?back\b|coins\b|off (?:on|over|above)\b|(?:\u0938\u0947 )?\u090a\u092a\u0930|(?:\/|per |a )mo(?:nth)?\b.*\bemi\b)/iu;
export const isAside = (before: string, after: string): boolean =>
  ASIDE_BEFORE.test(before.trimEnd()) || ASIDE_AFTER.test(after);

/** A price in the middle of a sentence is mentioned, not charged: "a fee of ₹29 will be added later". */
export const isProse = (before: string, after: string): boolean => {
  const count = (text: string) => text.match(/\p{L}[\p{L}\p{M}'\u2019-]*/gu)?.length ?? 0;
  return count(after) > 3 || (count(before) > 7 && /\b(?:of|for|at|is|by|extra|additional)\s*$/i.test(before));
};
