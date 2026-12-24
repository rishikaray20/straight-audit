import type { Evidence, Observation } from '../contract/index.ts';
import { type CopyKey, say } from '../copy/index.ts';
import { parsePrice } from '../money/index.ts';
import { type Draft, defineDetector, quote } from './define.ts';
import { type Place, placesOf, type Seen, seenIn } from './reading/places.ts';

type Notice = Observation['notices'][number];

const BILLING = new Set<Notice['kind']>(['recurring', 'renewal', 'trial']);
const PAYMENT = new Set(['card', 'upi']);

const PERIOD =
  /\b(?:days?|daily|weeks?|weekly|fortnight|months?|monthly|quarters?|quarterly|years?|yearly|annual|annually|mahin[ae]|hafte|sa+l)\b|\/\s*(?:mo|yr|wk)\b|दिन|सप्ताह|हफ्ते|महीन|माह|साल|वर्ष/i;
/** The length of a trial is not how often the plan is charged. */
const TRIAL_LENGTH =
  /\b\d+[- ](?:day|week|month)s?\b(?= (?:free|trial))|\b(?:free|trial)\s+(?:for|of|period of)\s+(?:the )?(?:first )?\d+[- ]\w+|\bfirst \d+ \w+/gi;
const SAME_PRICE = /same (?:price|amount|rate)|this (?:price|amount)/i;
const MESSAGE = '(?:sms|e-?mails?|whatsapp|messages?|texts?|calls?|notifications?|alerts?|notice)';
const TELLS = new RegExp(
  [
    String.raw`\b(?:remind|notif(?:y|ied|ication)|tells? you|let you know|inform|alert|(?:e-?mail|message|sms|text|whatsapp|call) you|advance notice)`,
    String.raw`\b${MESSAGE}\b.{0,60}\bbefore\b|\bbefore\b.{0,40}\b${MESSAGE}\b`,
    String.raw`\bbata(?:yenge|enge)|\byaad dila|\bsuchit|\bpehle\b.{0,30}\b${MESSAGE}\b|\b${MESSAGE}\b.{0,30}\bpehle\b`,
    'सूचित|सूचना|याद दिला|बताएंगे|बताएँगे|पहले.{0,40}(?:sms|एसएमएस|ईमेल|संदेश|मैसेज)|(?:sms|एसएमएस|ईमेल|संदेश|मैसेज).{0,40}पहले',
  ].join('|'),
  'i',
);
const ENDS_ITSELF =
  /\bno (?:card|payment)|(?:will )?(?:not|never) (?:be )?(?:charged|renew)|won'?t (?:be charged|renew)|ends? (?:by itself|automatically|on its own)/i;

const isRenewing = (places: readonly Place[], { part }: Seen<Notice>, all: readonly Seen<Notice>[]) => {
  if (!BILLING.has(part.kind) || ENDS_ITSELF.test(part.text)) return false;
  if (part.kind !== 'trial') return true;
  // A trial that asks for no payment details and names no renewal has nothing to charge.
  return (
    all.some((other) => other.part.kind === 'recurring' || other.part.kind === 'renewal') ||
    seenIn(places, 'fields').some((field) => PAYMENT.has(field.part.asks))
  );
};

/** A price beside a period, such as "Rs. 199 a month", in a line of the bill or on the plan. */
const periodRows = (places: readonly Place[]) =>
  seenIn(places, 'rows').filter(
    ({ part }) => part.amount > 0 && !part.struck && PERIOD.test(`${part.label} ${part.shown}`),
  );

const missingFrom = (places: readonly Place[], notices: readonly Seen<Notice>[]): CopyKey[] => {
  const texts = notices.map(({ part }) => part.text);
  const rows = periodRows(places);
  const hasAmount =
    rows.length > 0 ||
    notices.some(({ part }) => (part.amount ?? parsePrice(part.text) ?? 0) > 0 || SAME_PRICE.test(part.text));
  const hasPeriod = rows.length > 0 || texts.some((text) => PERIOD.test(text.replace(TRIAL_LENGTH, ' ')));
  const tells = seenIn(places, 'notices').some(({ part }) => TELLS.test(part.text));
  return [
    ...(hasAmount ? [] : ['missing.amount' as const]),
    ...(hasPeriod ? [] : ['missing.period' as const]),
    ...(tells ? [] : ['missing.notice' as const]),
  ];
};

const listed = (keys: readonly CopyKey[]): string => {
  const words = keys.map((key) => say(key));
  const last = words.pop() ?? '';
  return words.length === 0 ? last : say('list.and', { first: words.join(', '), last });
};

const look = (evidence: Evidence): Draft[] => {
  const places = placesOf(evidence, ['subscribe']);
  const all = seenIn(places, 'notices');
  const billing = all.filter((notice) => isRenewing(places, notice, all));
  const [first] = billing;
  if (!first) return [];
  const missing = missingFrom(places, billing);
  if (missing.length === 0) return [];
  const isTrial = billing.every(({ part }) => part.kind === 'trial');
  return [
    {
      strength: 'needs-eyes',
      say: isTrial ? 'finding.saas.trial' : 'finding.saas.silent',
      check: 'finding.saas.silent.check',
      words: { missing: listed(missing), notice: quote(first.part.text) },
      measures: [],
      records: billing.map(({ ref }) => ref),
      at: first.at,
      origin: first.part.origin,
    },
  ];
};

export const saasBilling = defineDetector({
  pattern: 'saas-billing',
  requires: [
    'recording-finished',
    'recording-whole',
    'subscribe-recorded',
    'subscribe-ended',
    'fields-read',
    'frames-readable',
  ],
  look,
});
