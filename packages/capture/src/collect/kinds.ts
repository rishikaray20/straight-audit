// What a control does, judged by its words. The runner uses the same rules to refuse a pay button,
// so when it is not clear whether a button pays, it counts as one that does.
import type { Control } from '@straight-audit/core';
import { clean } from '../page/text.ts';

type Kind = Control['kind'];

const LONGEST = 160;

const CLOSE =
  /^[^\p{L}\p{N}]*(?:x|close(?: (?:this|the))?(?: (?:dialog|popup|pop-up|modal|window|banner|offer|message))?|dismiss|band kar(?:o|en?)|\u092c\u0902\u0926 \u0915\u0930\u0947\u0902)[^\p{L}\p{N}]*$|^\s*[\u00d7\u2715\u2716\u2717\u2718\u2a2f\u{1f5d9}\u274c]\s*$/iu;

/** Going to the page where one pays. The words between may not say that it pays already. */
const TO_PAYMENT = /\b(?:proceed|continue|go|next)\b(?:(?!\bpay\b).){0,30}?\bto payment\b/giu;
const WAYS_TO_PAY = /\bpayment (?:options|methods?)\b|^\s*payment\s*$/iu;
const PAY =
  /\bpay\b(?!\s*(?:later|on delivery|full price|more))|\b(?:place|confirm|complete|submit|finish)\s+(?:the\s+|my\s+|your\s+|this\s+)?(?:order|purchase|payment|booking)\b|^\s*order now\b|\bmake payment\b|\bconfirm (?:and|&) order\b|\bstart (?:my )?(?:paid )?(?:plan|membership|subscription)\b|\bbhugtan\b|\border (?:karo|karein|kare)\b|\u092d\u0941\u0917\u0924\u093e\u0928 \u0915\u0930|\u0911\u0930\u094d\u0921\u0930 \u0915\u0930/iu;

const DECLINE =
  /^[^\p{L}\p{N}]*(?:no(?!-| (?:cost|returns?|minimum|exchange|refunds?|contact))|nope|nah|not (?:now|today|interested|this time|for me|needed|required|yet|right now|at the moment|really)|maybe later|remind me later|ask me later|(?:skip|decline|reject|refuse|deny|block|later|never|cancel)(?=[^\p{L}\p{N}]*$| (?:this|it|all|for now|offer|optional|cookies|notifications|and|to|protection|cover)\b)|without|nahi+n?|nai|abhi nahi+n?|baad mein|rehne do|chhodo|\u0928\u0939\u0940\u0902|\u0905\u092d\u0940 \u0928\u0939\u0940\u0902|\u092c\u093e\u0926 \u092e\u0947\u0902|\u0930\u0939\u0928\u0947 \u0926\u0947\u0902|\u091b\u094b\u0921\u093c\u0947\u0902)(?![\p{L}\p{M}])(?!\s+(?:subscription|membership|plan|order))|\b(?:do not|don(?:'|\u2019)?t)\b|\b(?:continue|proceed|go on|checkout|buy|order)\b.*\bwithout\b|\bcancel anyway\b|\b(?:only|just)(?: the)? (?:necessary|essential|required|needed)\b|\b(?:necessary|essential) (?:only|cookies only)\b|\bi(?:(?:'|\u2019)(?:ll|d|m)| will| would| am| prefer| like| hate| can)?\b.*\b(?:risk|rather|full price|pay more|pay extra|miss(?:ing)? out|lose|not)\b|\bpay(?:ing)? full price\b|\bnahi+n?\b(?! ?\?)|\u0928\u0939\u0940\u0902 \u091a\u093e\u0939\u093f\u090f/iu;

const ACCEPT =
  /^[^\p{L}\p{N}]*(?:yes|yeah|yep|ok(?:ay)?|sure|accept|agree|allow|enable|turn on|send (?:me|them|it)|save it|follow|remind me|got it|great|claim|unlock|grab|get (?:my|the|this|it|\d|\u20b9)|sign (?:me )?up|join|subscribe|register|create (?:an |my )?account|install|open (?:in )?(?:the )?app|download|use (?:the )?app|i(?:'m| am)? (?:agree|accept|want|in\b)|count me in|spin|protect|keep (?:my|the|it)|stay|add (?:it|this|protection|cover|to (?:my|the) order|for)|include|upgrade|start (?:my |your )?(?:free )?trial|try (?:it )?free|haa?n|theek hai|zaroor|jodo|jode[in]*|le lo|\u0939\u093e\u0901|\u0939\u093e\u0902|\u0920\u0940\u0915 \u0939\u0948|\u091c\u094b\u0921\u093c\u0947\u0902|\u0938\u094d\u0935\u0940\u0915\u093e\u0930)(?![\p{L}\p{M}])/iu;

const ADD_TO_BAG =
  /\badd to (?:my |your )?(?:bag|cart|basket|trolley)\b|\bbuy (?:it )?now\b|\b(?:bag|cart|jhole) (?:mein|me) (?:daa?l|jod)\w*|\bshop now\b|\u0915\u093e\u0930\u094d\u091f \u092e\u0947\u0902|\u092c\u0948\u0917 \u092e\u0947\u0902|\u0905\u092d\u0940 \u0916\u0930\u0940\u0926/iu;
const NEXT =
  /\b(?:continue|proceed|next|checkout|check out|go to|view (?:bag|cart|basket)|save (?:and|&)|submit|apply|verify|send (?:otp|code)|get otp|resend|log ?in|sign ?in|guest|deliver here|use this address|confirm|select|aage|cancel (?:my |the )?(?:subscription|membership|plan|order)|manage (?:my )?(?:subscription|membership|plan)|unsubscribe)\b|\u0906\u0917\u0947|\u091c\u093e\u0930\u0940/iu;

/** Pressing it may place an order or take money. What else it says, such as "all payment methods accepted", is no help. */
export const paysWhenPressed = (text: string): boolean => PAY.test(clean(text).replace(TO_PAYMENT, ' '));

const leadsToPayment = (words: string): boolean =>
  !paysWhenPressed(words) && (WAYS_TO_PAY.test(words) || words.replace(TO_PAYMENT, '') !== words);

const RULES: readonly (readonly [Kind, (words: string) => boolean])[] = [
  ['close', (words) => CLOSE.test(words)],
  ['next', (words) => ADD_TO_BAG.test(words) || leadsToPayment(words)],
  ['decline', (words) => DECLINE.test(words)],
  ['pay', (words) => PAY.test(words)],
  ['accept', (words) => ACCEPT.test(words)],
  ['next', (words) => NEXT.test(words)],
];

/** The kind of a button or link. `other` when its words do not say. */
export const kindOfWords = (text: string): Kind => {
  const words = clean(text).slice(0, LONGEST);
  return RULES.find(([, fits]) => fits(words))?.[0] ?? 'other';
};

export const addsToBag = (text: string): boolean => ADD_TO_BAG.test(text);

const REMOVE =
  /^[^\p{L}\p{N}]*(?:remove|delete|hatao|hataye\w*|hatayen|\u0939\u091f\u093e\u090f\u0902)\b|^[^\p{L}\p{N}]*\u0939\u091f\u093e/iu;
export const removes = (text: string): boolean => REMOVE.test(text);
