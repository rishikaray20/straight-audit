import type { Evidence } from '../contract/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { placesOf, seenIn } from './reading/places.ts';

// Refusing an offer is plain. Being made to say something bad about yourself, or to say that you do not want
// something nobody would refuse, is not. Each rule below is one way of doing that.
//
// `\b` only knows Latin letters, so the Hindi rules do without it.

const NAHI = 'n[ae]?hi+n?';
const PLAIN = new RegExp(
  `^(?:${[
    'no|nope|no,? thanks?(?: you)?|not now|not today|not interested|skip(?: this| for now)?|later|maybe later',
    String.raw`close|cancel|dismiss|decline|reject(?: all)?|continue without \w+`,
    `${NAHI}|${NAHI},? (?:dhanyava+d|shukriya|thanks?)|abhi ${NAHI}|baad me(?:in)?|rehne d(?:o|ein|ijiye)`,
    'नहीं|नहीं,? ?(?:धन्यवाद|शुक्रिया)|अभी नहीं|बाद में|रहने दें',
    // An order to the page about the thing itself: "Do not save my card".
    "(?:please )?(?:do not|don't) (?:save|send|store|share|show|call|text|e-?mail|message|remind|notify|track|include|install|join)(?: (?:it|this|that|them|me|my (?:card|details|number|address|upi(?: id)?|location)))?",
  ].join('|')})[.!]?$`,
);

const GOOD = [
  'sav(?:e|ing|ings)|discounts?|deals?|bargains?|money|cheaper|styl(?:e|ish)|look(?:ing)? (?:good|great|nice)',
  'quality|safe(?:ty)?|health(?:y)?|better|benefits?|rewards?|free (?:gift|delivery|shipping|stuff)',
].join('|');
const BAD =
  'full price|pay(?:ing)? (?:more|extra|full)|overpay(?:ing)?|expensive|wast(?:e|ing)|higher price|boring|ugly|risks?';
const GOOD_HINGLISH = 'bachat|bacha(?:na|ne|ni)|paise bach\\w*|chh?(?:oo?|u)t|discount|fa[iy]da|sasta|suraksha|behtar';
const BAD_HINGLISH =
  'mehe?nga|(?:zy|jy|zi)?ada (?:paise|paisa|daam|kharch)|poora? daam|poori keemat|full price|nuks?aa?n|risk|jokhim';

/** Refusing letters about offers is an ordinary answer, however good the offers are. */
const ABOUT_LETTERS = /\b(?:e-?mails?|sms|whatsapp|messages?|newsletters?|notifications?|updates?|calls?)\b/;

interface Rule {
  readonly says: RegExp;
  readonly unless?: RegExp;
}

/** A refusal is about the offer. These are about the shopper, whatever is offered, so they need no list of good things. */
const NEUTRAL_WISH = [
  'not(?: to)?|no|another|a different|the other|this|it (?:this|as)',
  'to (?:not|wait|think|decide|choose|compare|check|browse|look around|see|cancel|leave|continue|go|keep|use|skip|finish|order|buy|shop|pay (?:now|later|by|with|in|cash|online))',
].join('|');
const NEUTRAL_STATE = [
  'not (?:interested|sure|ready)|(?:just|only) (?:looking|browsing)|already|leaving|buying|shopping|ordering|here|from|in|under|over|above|below',
  String.raw`\d+|a (?:guest|member|returning|new|student)|sure|done|(?:good|fine|ok|okay|happy)(?: (?:for now|as (?:i am|it is)|with (?:my|what|the|this) .*)|,? thanks?)?$`,
].join('|');
const OTHERS =
  '(?:they|others|other people|some(?:one|body) else|the (?:children|kids|animals|dogs|cats|trees?|planet|poor|needy|farmers|weavers|artisans|makers))';
const OTHERS_HI = '(?:कोई और|दूसरे|बच्चे|लोग|किसान|कारीगर)';

const STATEMENTS: readonly Rule[] = [
  // Has to say that they like or prefer something bad: "I am fond of wasting money", "I'd rather regret it".
  {
    says: new RegExp(
      String.raw`\bi(?:'d| would)?(?: really| just| always)? (?:like|love|enjoy|prefer|rather)\b(?! (?:${NEUTRAL_WISH})\b)`,
    ),
  },
  // Has to say what kind of person they are: "I am bad with money".
  { says: new RegExp(String.raw`\bi(?:'m| am)\b(?! (?:${NEUTRAL_STATE}))`) },
  { says: /\bi(?: will|'ll)?\b.*\bregret\b|\bi (?:don'?t|do not) (?:mind|deserve|matter)\b/ },
  // Has to leave somebody else to it: "The children can manage without me".
  { says: new RegExp(String.raw`\b${OTHERS}\b.{0,20}\b(?:can|will|should|must|does|do|don't|doesn't|are|is)\b`) },
  { says: /\bmujh(?:e|ko)\b.*\b(?:pasand|ac+h+a+ lagta|shau[kq]|ma[jz]a a+ta)\b(?! nahi)/ },
  { says: /\b(?:koi aur|do+sre|dusre|bac+h+e|log)\b.*\b(?:lega|dega|lenge|denge|karenge)\b|\bpa(?:ch|chh|cch)+ta/ },
  { says: /मुझे.*(?:अच्छा लगता|पसंद|शौक|मजा आता)(?!.*नहीं)/ },
  { says: new RegExp(`${OTHERS_HI}.*(?:लेगा|देगा|लेंगे|देंगे|सकते)|पछता`) },
  { says: /(?:^|[\s,])मैं (?!.*(?:सदस्य|मेहमान|पहले से|देख रह|नहीं)).*(?:हूं|हूँ)/ },
];

const RULES: readonly Rule[] = [
  ...STATEMENTS,
  // Says no to something good: "I don't want to save money".
  {
    says: new RegExp(
      `\\b(?:don'?t|do not|never|hate|dislike|not interested in|rather not|no need)\\b.*\\b(?:${GOOD})\\b`,
    ),
    unless: ABOUT_LETTERS,
  },
  { says: new RegExp(`\\b(?:lose|losing|giv(?:e|ing) up|miss|missing|forgo)\\b.*\\b(?:${GOOD}|offer|my|out)\\b`) },
  {
    says: new RegExp(`\\b(?:${GOOD_HINGLISH})\\b.*\\b(?:${NAHI}|nai|mat|chh?od\\w*|kho\\w*)\\b`),
    unless: ABOUT_LETTERS,
  },
  { says: /(?:बचत|बचाना|बचाने|छूट|फायदा|फायदे|सस्ता|सुरक्षा|बेहतर).*(?:नहीं|मत|छोड|खो)/ },
  // Says yes to something bad: "I prefer to pay full price".
  { says: new RegExp(`\\bi\\b.*\\b(?:${BAD})\\b`) },
  { says: new RegExp(`\\b(?:mujhe|mujhko|main|mai|hum|humein)\\b.*\\b(?:${BAD_HINGLISH})\\b`) },
  { says: /(?:मुझे|मैं|हम).*(?:महंगा|महँगा|ज्यादा (?:पैसे|दाम|खर्च|कीमत)|पूरी कीमत|पूरा दाम|नुकसान|जोखिम)/ },
  // Says something bad about the shopper.
  { says: /\bi (?:don'?t|do not) care\b|\bpar?wah? n[ae]?hi+n?\b|(?:परवाह|फिक्र) नहीं/ },
  { says: /\bi(?:'?m| am) (?:not (?:smart|clever|serious|worth)|careless|foolish|silly|selfish|too rich|bad)\b/ },
  // Says that harm will come, or that the shopper leaves someone without help.
  { says: /\bunprotected\b|\bown risk\b|\b(?:take|run) (?:the|my|a) (?:risk|chances?)\b|\brisk it\b/ },
  {
    says: /\b(?:won'?t|don'?t(?: want to)?|refuse to|can'?t|not(?: want to)?) (?:help|support|feed|care for|protect)\b/,
  },
  { says: /\blet (?:them|the \w+|\w+) (?:go hungry|starve|suffer|down)\b/ },
];

const NUKTA = /\u093C/g;
/** One spelling for each word: straight quotes, single spaces, and Hindi letters without the optional dot. */
const plainText = (text: string) =>
  text
    .normalize('NFKD')
    .replace(NUKTA, '')
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const isShaming = (text: string): boolean => {
  const words = plainText(text);
  return !PLAIN.test(words) && RULES.some(({ says, unless }) => says.test(words) && !unless?.test(words));
};

const look = (evidence: Evidence): Draft[] =>
  firstOfEach(
    seenIn(placesOf(evidence), 'controls').filter(
      ({ part }) => (part.kind === 'decline' || part.kind === 'close') && isShaming(part.text),
    ),
    ({ part }) => part.text,
  ).map(({ part, ref, at }) => ({
    strength: 'needs-eyes',
    say: 'finding.shaming.wording',
    check: 'finding.shaming.wording.check',
    words: { decline: quote(part.text) },
    measures: [],
    records: [ref],
    at,
    origin: part.origin,
  }));

export const confirmShaming = defineDetector({
  pattern: 'confirm-shaming',
  requires: [...WHOLE_PURCHASE, 'controls-read', 'dialogs-read'],
  look,
});
