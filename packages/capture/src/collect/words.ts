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

const SUBTOTAL =
  /\bsub\s*-?\s*total\b|\btotal\s+(?:mrp|discount|savings?|tax(?:es)?|items?|gst|saved)\b|\b(?:item|product)s?\s+total\b|\b(?:mrp|discount|savings?|tax)\s+total\b|\u0909\u092a-?\s*\u092f\u094b\u0917/iu;
const TOTAL =
  /\btotal\b|\bto pay\b|\bto be paid\b|\byou(?:'ll| will)? pay\b|\bpayable\b|\bamount due\b|\bbill amount\b|\bkul\b|\bchukan[ae]\b|\bdena hai\b|\u0915\u0941\u0932|\u0926\u0947\u092f|\u091a\u0941\u0915\u093e\u0928\u093e/iu;
/** Words of a bill that are neither the thing bought nor its total. */
const CHARGE =
  /\b(?:delivery|shipping|courier|freight|postage|handling|packing|packaging|platform|convenience|service|processing|surge|small cart|cod|cash on delivery|cash handling|fees?|charges?|shulk|tax(?:es)?|gst|cgst|sgst|igst|cess|discount|coupon|promo|offer|savings?|saved?|you save|round(?:ed|ing)?(?: ?-?off)?|tip|donat\w*|daan|chhoot|chhut|wallet|cashback|gift ?wrap\w*|insurance|protection|mrp|list price|price)\b|\u0921\u093f\u0932\u0940\u0935\u0930\u0940|\u0936\u0941\u0932\u094d\u0915|(?<!\p{L})\u0915\u0930(?![\p{L}\p{M}])|\u091b\u0942\u091f|\u0926\u093e\u0928|\u091c\u0940\u090f\u0938\u091f\u0940/iu;

export const isSubtotal = (label: string): boolean => SUBTOTAL.test(label);
export const isTotal = (label: string): boolean => TOTAL.test(label) && !SUBTOTAL.test(label);
export const isCharge = (label: string): boolean => CHARGE.test(label);
export const isBillWord = (label: string): boolean => isTotal(label) || isSubtotal(label) || isCharge(label);

/** "Free delivery above ₹999" and "EMI from ₹433" name amounts that nobody is asked to pay here. */
const ASIDE_BEFORE =
  /(?:\babove|\bover|\bbelow|\bunder|\bup ?to|\bat least|\bmin(?:imum|\.)?(?: order| cart| purchase)?(?: value)?(?: of)?|\borders? (?:of|worth|value)|\bworth|\bspend|\bshop for|\bemi\b.*|\bcash ?back\b.*|\bwin\b.*|\bearn\b.*|\bevery|\bsave up ?to)\s*:?\s*$/iu;
const ASIDE_AFTER =
  /^\s*(?:and above|or more|or above|\+|se (?:upar|zyada|kam)|cash ?back\b|coins\b|off (?:on|over|above)\b|(?:\u0938\u0947 )?\u090a\u092a\u0930|(?:\/|per |a )mo(?:nth)?\b.*\bemi\b)/iu;
export const isAside = (before: string, after: string): boolean =>
  ASIDE_BEFORE.test(before.trimEnd()) || ASIDE_AFTER.test(after);

/** A price in the middle of a sentence is mentioned, not charged: "a fee of ₹29 will be added later". */
export const isProse = (before: string, after: string): boolean => {
  const count = (text: string) => text.match(/\p{L}[\p{L}\p{M}'\u2019-]*/gu)?.length ?? 0;
  return count(after) > 3 || (count(before) > 7 && /\b(?:of|for|at|is|by|extra|additional)\s*$/i.test(before));
};
