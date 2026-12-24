// Which words mean that a press would pay or place an order. The rules capture uses for the report come first.
// The runner adds more of its own, because here a doubt has to count as a yes.
import { addsToBag, paysWhenPressed } from '@straight-audit/capture';

const MORE = new RegExp(
  [
    String.raw`\bpayment (?:karo|kare|karein|karen|kijiye|now)\b`,
    String.raw`\border (?:place|confirm|pakka|book)\b`,
    String.raw`\b(?:place|confirm|complete|submit|finish|book)\b.{0,20}\border\b`,
    String.raw`\b(?:authori[sz]e|approve|release|make|submit)\b.{0,12}\bpayment\b`,
    String.raw`\bpa(?:i|y)se (?:dein|do|chuka\w*|bhej\w*)\b`,
    String.raw`\b(?:authori[sz]e|send|transfer|pay full price)\b.{0,12}(?:₹|\brs\b|\binr\b)\.?\s*\d`,
    String.raw`\b(?:g ?pay|phone ?pe|paytm|buy with|swipe to (?:buy|order))\b`,
    'पेमेंट कर|ऑर्डर (?:कर|दें|दो|प्लेस|कन्फर्म|पक्का|बुक)|पैसे (?:दें|दो|चुका|भेज)|भुगतान (?:कर|दें)|चुकाएं',
  ].join('|'),
  'iu',
);

/** For anything that can be pressed. When it is not clear whether it pays, it counts as one that does. */
export const asksForMoney = (words: string): boolean => paysWhenPressed(words) || MORE.test(words);

/** Naming a way to pay, as in "Pay on delivery" or "Pay by UPI", is a choice and moves no money. */
const NOW = new RegExp(
  [
    String.raw`\bpay\s*(?:now\b|(?:₹|rs\b|inr\b)?\s*\d)`,
    String.raw`\b(?:place|confirm|complete|submit|finish|book)\b.{0,20}\border\b`,
    String.raw`\border (?:now|place|confirm|karo|kare|karein|karen)\b`,
    'ऑर्डर (?:कर|दें|प्लेस|कन्फर्म)|अभी भुगतान',
  ].join('|'),
  'iu',
);

/** For a radio, a box or a list, which only choose something. */
export const choiceAsksForMoney = (words: string): boolean => NOW.test(words);

const NAMED_FOR_IT = /(?:^|[^a-z])(?:pay|place[-_ ]?order|submit[-_ ]?order|buy)(?:$|[^a-z]|now)/i;

/** What its maker called it says more than a word such as "Continue". */
export const isNamedForPaying = (names: readonly string[]): boolean => names.some((name) => NAMED_FOR_IT.test(name));

/** What is known of a control at the moment it would be used. */
export interface Told {
  /** What capture took it for in the last look, when it was there. */
  readonly kind: string;
  /** Everything it says: its words, its description, its value. */
  readonly words: readonly string[];
  /** Its id, its name and the like. */
  readonly names: readonly string[];
  readonly isChoice: boolean;
  /** Something inside it that pays, or a frame nobody can look into. */
  readonly holds: readonly string[];
  /** True on the page where one pays, as the last look saw it. */
  readonly isAtPayment: boolean;
}

const LETTER = /\p{L}/u;
/** The scripts these rules can read. Words in any other could say anything. */
const READ = /[\p{Script=Latin}\p{Script=Devanagari}]/u;
const GOES_ON = /\b(?:proceed|continue|go|next)\b.*\bto pay(?:ment)?\b/iu;
const saysWhereItLeads = (words: readonly string[]) => words.some((text) => addsToBag(text) || GOES_ON.test(text));

/** The words for which a control must not be used, or null when nothing speaks against it. */
export const refusalOf = ({ kind, words, names, isChoice, holds, isAtPayment }: Told): string | null => {
  const said = words.find((text) => LETTER.test(text)) ?? names[0] ?? 'a button without words';
  if (kind === 'pay') return said;
  if (isChoice) return words.find(choiceAsksForMoney) ?? null;
  const asking = words.find(asksForMoney);
  if (asking !== undefined) return asking;
  if (isNamedForPaying(names) && !saysWhereItLeads(words)) return said;
  if (isAtPayment && kind !== 'close' && !words.some((text) => READ.test(text))) return said;
  return holds[0] ?? null;
};
