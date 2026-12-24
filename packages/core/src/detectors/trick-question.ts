import type { Control, Evidence, Observation } from '../contract/index.ts';
import { say } from '../copy/index.ts';
import { type Draft, defineDetector, firstOfEach, quote, WHOLE_PURCHASE } from './define.ts';
import { placesOf, type Seen, seenIn } from './reading/places.ts';

const EMPHASIS =
  /\b(?:not only|why not|if not|whether or not|do not worry|don'?t worry|don'?t miss(?: out)?)\b|^\s*(?:no|nahi+n?|नहीं)[,.!]\s*/gi;
const REFUSAL = [
  String.raw`\b(?:not|never|cannot|no longer|opt(?:ing)?[- ]out|un(?:tick|check|select|subscribe)|n[ae]?hi+n?)\b`,
  String.raw`\bmat (?:kar|bhej|jod|dikha|bata|do)`,
  String.raw`\b(?:do|does|did|wo|would|ca|could|is|are|should)n'?t\b`,
  // "na" and "न" refuse in front of the verb. At the end of a sentence they only ask for agreement.
  String.raw`\bna(?=\s+\p{L})`,
  String.raw`नहीं|मत|(?<![\p{L}\p{M}])न(?![\p{L}\p{M}])`,
].join('|');
/** These turn a sentence round without refusing anything by themselves: "add a gift box without a card". */
const TURN = String.raw`\b(?:without|unless|bina)\b|बिना`;

/** Things a shop would like a yes to. "Do not ring the bell" is an instruction, not a refusal. */
const WANTED = [
  String.raw`\b(?:receiv|send|get\b|e-?mail|sms|whatsapp|offers?\b|newsletter|updates?\b|shar(?:e|ing)|contact|market)`,
  String.raw`\b(?:subscri|renew|keep\b|add\b|donat|cover|insur|protect|notif|bhej|chahiye)`,
  'भेज|ऑफर|संदेश|ईमेल|चाहिए|दान|बीमा|जोड',
].join('|');

const NEGATIVES = new RegExp(`${REFUSAL}|${TURN}`, 'giu');
const REFUSES_WANTED = new RegExp(`(?:${REFUSAL}).*(?:${WANTED})`, 'iu');

const plain = (text: string) => text.replace(/[\u2018\u2019\u02BC]/g, "'").replace(EMPHASIS, ' ');

export const countNegatives = (text: string): number => plain(text).match(NEGATIVES)?.length ?? 0;

const isHardBox = (text: string) => countNegatives(text) >= 2 || REFUSES_WANTED.test(plain(text));

const boxes = (evidence: Evidence): Draft[] =>
  firstOfEach(
    seenIn(placesOf(evidence), 'controls').filter(({ part }) => part.kind === 'checkbox' && isHardBox(part.text)),
    ({ part }) => part.text,
  ).map(({ part, ref, at }) => ({
    strength: 'needs-eyes',
    say: 'finding.trick.negative',
    check: 'finding.trick.negative.check',
    // Two negatives cancel out. An odd number is left over, and ticking the box refuses.
    words: { question: quote(part.text), meaning: say(countNegatives(part.text) % 2 === 1 ? 'means.no' : 'means.yes') },
    measures: [],
    records: [ref],
    at,
    origin: part.origin,
  }));

const BARE_YES = /^(?:yes|ok(?:ay)?|sure|haan?|ji haan?|हाँ|हां|जी हाँ)[.!]?$/i;
const BARE_NO = /^(?:no|nahi+n?|नहीं)[.!]?$/i;
const BARE_CANCEL = /^(?:cancel|radd|रद्द(?: करें)?)$/i;
const SAYS_YES = /^(?:yes|ok(?:ay)?|sure|haan?|हाँ|हां)\b|^(?:हाँ|हां)/i;
const SAYS_NO = /^(?:no|nahi+n?)\b|^नहीं/i;
/** Questions about giving something up, where "cancel" could mean either answer and "no" means keep. */
const ENDING = /\b(?:cancel|stop|leave|remove|delete|unsubscribe|exit|end|quit|lose|discard|radd|hata)|रद्द|हटा|छोड़|बंद/i;
const GOES_AHEAD =
  /^(?:no|nahi+n?|नहीं)[,.\s]+(?:please )?(?:add|include|keep it|sign me|send|continue with|yes|jod|जोड़)/i;

/** The last one asked, since that is the one the buttons under it answer. */
const questionIn = (text: string): string | null =>
  text
    .match(/[^.!?\u0964\n]*\?/g)
    ?.at(-1)
    ?.trim() ?? null;

type Dialog = Observation['dialogs'][number];

const isMismatched = (question: string, accept: string, decline: string): boolean => {
  const negatives = countNegatives(question);
  const ending = ENDING.test(question);
  if (negatives > 0 && (BARE_YES.test(accept) || BARE_NO.test(decline))) return true;
  if (ending && [accept, decline].some((answer) => BARE_CANCEL.test(answer))) return true;
  if (negatives === 0 && SAYS_YES.test(accept) && countNegatives(accept) > 0) return true;
  return negatives === 0 && !ending && (GOES_AHEAD.test(decline) || SAYS_YES.test(decline) || SAYS_NO.test(accept));
};

const answersOf = ({ observation, part }: Seen<Dialog>, kind: Control['kind']) =>
  observation.controls.find((control) => part.controls.includes(control.id) && control.kind === kind);

const pairs = (evidence: Evidence): Draft[] =>
  firstOfEach(seenIn(placesOf(evidence), 'dialogs'), ({ part }) => part.key).flatMap((seen) => {
    const question = questionIn(seen.part.text);
    const [accept, decline] = [answersOf(seen, 'accept'), answersOf(seen, 'decline')];
    if (!question || !accept || !decline || !isMismatched(question, accept.text, decline.text)) return [];
    const prefix = seen.ref.slice(0, seen.ref.length - seen.part.id.length);
    return [
      {
        strength: 'needs-eyes',
        say: 'finding.trick.pair',
        check: 'finding.trick.pair.check',
        words: { question: quote(question), accept: quote(accept.text), decline: quote(decline.text) },
        measures: [],
        records: [seen.ref, prefix + accept.id, prefix + decline.id],
        at: seen.at,
        origin: seen.part.origin,
      } satisfies Draft,
    ];
  });

export const trickQuestion = defineDetector({
  pattern: 'trick-question',
  requires: [...WHOLE_PURCHASE, 'controls-read', 'dialogs-read'],
  look: (evidence) => [...boxes(evidence), ...pairs(evidence)],
});
