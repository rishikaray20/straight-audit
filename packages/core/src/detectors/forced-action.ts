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

const step = (ask: CopyKey, { ref, at, part }: Seen<Pick<Dialog | Field, 'origin'>>): Draft => ({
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

const ACCOUNT_BUTTON =
  /\b(?:create|make|open|set up) (?:an? |your |my |the )?(?:new )?account\b|\bsign ?up\b|\bregister\b|\baccount ban(?:a|e)|खाता (?:बना|खोल)|रजिस्टर/i;
const LOGIN_BUTTON = /\b(?:log|sign) ?in\b|लॉग ?इन/i;
const ON_THE_WAY = new Set(['address', 'account', 'other']);

/** A step whose only way on is a button that makes an account. A code sent to a phone is not one: it proves a number. */
const accounts = (evidence: Evidence): Draft[] =>
  placesOf(evidence, ['purchase'])
    .filter(({ observation: { stage, ran, controls, fields } }) => {
      if (!ON_THE_WAY.has(stage) || !ran.includes('controls') || !fields.some(({ required }) => required)) return false;
      const ways = controls.filter(({ kind, text }) => kind === 'next' || kind === 'pay' || ACCOUNT_BUTTON.test(text));
      return (
        !controls.some((control) => isWayOut(control)) &&
        ways.some(({ text }) => ACCOUNT_BUTTON.test(text) || LOGIN_BUTTON.test(text)) &&
        ways.every(({ text }) => ACCOUNT_BUTTON.test(text) || LOGIN_BUTTON.test(text))
      );
    })
    .slice(0, 1)
    .flatMap((place) => {
      const button = seenIn([place], 'controls').find(
        ({ part }) => ACCOUNT_BUTTON.test(part.text) || LOGIN_BUTTON.test(part.text),
      );
      if (!button) return [];
      const ask = ACCOUNT_BUTTON.test(button.part.text) ? 'ask.signup' : 'ask.login';
      return [{ ...step(ask, { ...button }), records: [button.ref] }];
    });

const NOT_A_PURCHASE =
  /deliver|shipping|courier|express|standard|slot|pick-?up|\bpay|upi|card|\bcod\b|\bemi\b|size|colou?r|डिलीवरी|भुगतान/i;

/** Choices that must be made, on a step after the product, of which every one costs money. */
const purchases = (evidence: Evidence): Draft[] =>
  placesOf(evidence, ['purchase'])
    .filter(({ observation }) => observation.stage !== 'product')
    .flatMap((place) => {
      const choices = seenIn([place], 'controls').filter(({ part }) => part.kind === 'radio');
      return [...Map.groupBy(choices, ({ part }) => part.group).values()].flatMap((group) => {
        const [first] = group;
        const isForced = place.observation.fields.some(
          ({ required, label }) => required && group.every(({ part }) => label.includes(part.text)),
        );
        const isPriced = group.every(({ part }) => (part.amount ?? 0) > 0 && !NOT_A_PURCHASE.test(part.text));
        return first && isForced && isPriced
          ? [{ ...step('ask.purchase', first), records: group.map(({ ref }) => ref) }]
          : [];
      });
    })
    .slice(0, 1);

/** Somebody else's number or address, and a yes to advertising, are never needed to send a parcel. */
const OF_SOMEBODY_ELSE = /\b(?:friend|relative|colleague|neighbou?r|referral|dost|rishtedar)s?\b|दोस्त|मित्र|रिश्तेदार/i;
const ADVERTISING =
  /\b(?:offers?|deals?|promotion\w*|marketing|newsletters?|advert\w*|updates about (?:sales|products))\b|ऑफ़?र|विज्ञापन/i;
const NOT_FOR_AN_ORDER =
  /\bcontacts\b|\b(?:birth|dob|anniversary|gender|marital|religion|caste|income|occupation|aadha+r|passport|janm)|जन्म|लिंग|आधार|आय\b/i;

const isUnneeded = ({ asks, required, label }: Field) =>
  required &&
  (asks === 'birthday' ||
    asks === 'government-id' ||
    OF_SOMEBODY_ELSE.test(label) ||
    (asks === 'other' &&
      (NOT_FOR_AN_ORDER.test(label) ||
        ADVERTISING.test(
          label
            .normalize('NFKD')
            .replace(/\u093C/g, '')
            .normalize('NFC'),
        ))));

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
  look: (evidence) => {
    const secrets = passwords(evidence);
    return [
      ...walls(evidence),
      ...(secrets.length > 0 ? secrets : accounts(evidence)),
      ...purchases(evidence),
      ...unneeded(evidence),
    ];
  },
});
