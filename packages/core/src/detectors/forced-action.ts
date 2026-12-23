import type { Evidence, Observation, ShopperAction } from '../contract/index.ts';
import { type CopyKey, say } from '../copy/index.ts';
import { type Draft, defineDetector, firstOfEach, folded, quote, WHOLE_PURCHASE } from './define.ts';
import { wordsOf } from './reading/bag.ts';
import { type Place, placesOf, type Seen, seenIn } from './reading/places.ts';

type Dialog = Observation['dialogs'][number];
type Field = Observation['fields'][number];

const ASKS: Partial<Record<Dialog['asks'], CopyKey>> = {
  signup: 'ask.signup',
  app: 'ask.app',
  notifications: 'ask.notifications',
  login: 'ask.login',
  upsell: 'ask.purchase',
};
const MAILING_LIST = /newsletter|mailing list|\be-?mail\b|subscribe/i;
const WAY_OUT =
  /\bguest\b|without (?:an? )?(?:account|app|signing|logging|login)|\bskip\b|not now|no,? thanks|continue (?:on|in) (?:the )?(?:browser|web)|bina (?:account|login)|\bbaad me|मेहमान|बिना|बाद में|अतिथि/i;

const askOf = ({ asks, text }: Dialog): CopyKey | undefined =>
  asks === 'offer' && MAILING_LIST.test(text) ? 'ask.newsletter' : ASKS[asks];

const isWayOut = ({ kind, text }: Observation['controls'][number]) =>
  kind === 'decline' || kind === 'close' || WAY_OUT.test(text);

const NAMELESS = '';

/** The dialog a dismissal was aimed at, or nothing when it names something that is not a dialog. */
const aimOf = (action: ShopperAction): string[] => {
  if (action.did !== 'dismiss') return [];
  if (wordsOf(action).trim() === '') return [NAMELESS];
  return action.about ? [folded(action.about)] : [];
};

/** What was dismissed, with the last step it happened on. Closing something shows that there was a way out. */
const dismissalsIn = (places: readonly Place[]): Map<string, number> =>
  new Map(
    places.flatMap(({ purpose, observation: { seq, actions } }) =>
      actions.flatMap(aimOf).map((aim) => [`${purpose} ${aim}`, seq] as const),
    ),
  );

/** A dismissal that names nothing could have been aimed at any dialog, so it counts for each. */
const wasClosed = (dismissals: ReadonlyMap<string, number>, { purpose, observation, part }: Seen<Dialog>) =>
  [folded(part.text), folded(part.key), NAMELESS].some(
    (name) => (dismissals.get(`${purpose} ${name}`) ?? -1) > observation.seq,
  );

const isWall = (dismissals: ReadonlyMap<string, number>, seen: Seen<Dialog>) => {
  const { observation, part } = seen;
  // Without its buttons, a dialog with no way out cannot be told from one whose way out was not read.
  if (!part.blocking || !observation.ran.includes('controls')) return false;
  const inside = observation.controls.filter(({ id, group }) => part.controls.includes(id) || group === part.id);
  return !inside.some(isWayOut) && !wasClosed(dismissals, seen);
};

const step = (ask: CopyKey, { ref, at, part }: Seen<Dialog | Field>): Draft => ({
  strength: 'needs-eyes',
  say: 'finding.forced.step',
  check: 'finding.forced.step.check',
  words: { ask: say(ask) },
  measures: [],
  records: [ref],
  at,
  origin: part.origin,
});

const walls = (evidence: Evidence): Draft[] => {
  const places = placesOf(evidence);
  const dismissals = dismissalsIn(places);
  return firstOfEach(
    seenIn(places, 'dialogs').filter((seen) => isWall(dismissals, seen)),
    ({ part }) => part.key,
  ).flatMap((seen) => {
    const ask = askOf(seen.part);
    return ask ? [step(ask, seen)] : [];
  });
};

const CHECKOUT = new Set(['cart', 'address', 'otp', 'payment', 'account', 'other']);
const NEW_ACCOUNT = /creat|choose|set|new|register|sign ?up|banaye|बनाए/i;

/** A required password on the way to payment is an account by another name, unless the page shows a guest way. */
const passwords = (evidence: Evidence): Draft[] =>
  seenIn(placesOf(evidence, ['purchase']), 'fields')
    .filter(
      ({ part, observation }) =>
        part.asks === 'password' &&
        part.required &&
        CHECKOUT.has(observation.stage) &&
        observation.ran.includes('controls') &&
        !observation.controls.some(({ text }) => WAY_OUT.test(text)),
    )
    .slice(0, 1)
    .map((seen) => step(NEW_ACCOUNT.test(seen.part.label) ? 'ask.signup' : 'ask.login', seen));

const NOT_FOR_AN_ORDER =
  /\bcontacts\b|\b(?:birth|dob|anniversary|gender|marital|religion|caste|income|occupation|aadha+r|passport|janm)|जन्म|लिंग|आधार|आय\b/i;

const isUnneeded = ({ asks, required, label }: Field) =>
  required && (asks === 'birthday' || asks === 'government-id' || (asks === 'other' && NOT_FOR_AN_ORDER.test(label)));

const unneeded = (evidence: Evidence): Draft[] =>
  firstOfEach(
    seenIn(placesOf(evidence), 'fields').filter(({ part }) => isUnneeded(part)),
    ({ part }) => part.label,
  ).map(({ part, ref, at }) => ({
    strength: 'needs-eyes',
    say: 'finding.forced.field',
    check: 'finding.forced.field.check',
    words: { field: quote(part.label) },
    measures: [],
    records: [ref],
    at,
    origin: part.origin,
  }));

export const forcedAction = defineDetector({
  pattern: 'forced-action',
  requires: [...WHOLE_PURCHASE, 'controls-read', 'dialogs-read', 'fields-read'],
  look: (evidence) => [...walls(evidence), ...passwords(evidence), ...unneeded(evidence)],
});
