// The recorded steps as something the runner can do again. It names what was pressed and which fields were
// filled, and never what was typed: the runner has a made-up guest of its own for that.
import {
  type Field,
  type GuestField,
  type Journey,
  type Observation,
  type ReplayScript,
  type ReplayStep,
  replayScript,
  type ShopperAction,
  type Stage,
} from '@straight-audit/core';

/** The runner refuses to press these. Leaving them out says so earlier. */
export type Pays = (words: string) => boolean;

const MOST_STEPS = 80;
const MASK = '\u2022\u2022\u2022';

const BY_FIELD: Partial<Record<Field['asks'], GuestField>> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  address: 'address',
  pincode: 'pincode',
};
const PLACES: readonly (readonly [RegExp, GuestField])[] = [
  [/\bstate\b|\u0930\u093e\u091c\u094d\u092f/i, 'state'],
  [/\b(?:city|town|district)\b|\u0936\u0939\u0930/i, 'city'],
];

const guestFor = ({ target }: ShopperAction, fields: readonly Field[]): GuestField | undefined => {
  const words = `${target.name} ${target.css}`;
  const asks = fields.find(({ label }) => label !== '' && label === target.name)?.asks;
  const known = asks === undefined ? undefined : BY_FIELD[asks];
  // City and state are asked for as parts of an address.
  return known === 'address' ? (PLACES.find(([place]) => place.test(words))?.[1] ?? known) : known;
};

interface Moment {
  readonly action: ShopperAction;
  /** The page it was done on, and the one it led to. */
  readonly before: Observation;
  readonly after: Observation;
}

const reachOf = ({ before, after, action }: Moment): { reach?: Stage } =>
  after.stage !== before.stage && after.actions.at(-1) === action ? { reach: after.stage } : {};

const chooseOf = (moment: Moment): ReplayStep[] => {
  const { target, about } = moment.action;
  const guest = guestFor(moment.action, moment.before.fields);
  if (guest) return [{ do: 'fill', target, guest }];
  // The choice itself was private and was covered, so nobody can make it again.
  if (about?.includes(MASK)) return [];
  return [{ do: 'choose', target, option: (about ?? target.name).slice(0, 200) }];
};

const stepsFor = (moment: Moment, pays: Pays): ReplayStep[] => {
  const { action, before, after } = moment;
  const { did, target } = action;
  if (did === 'navigate' || did === 'back') return [{ do: 'open', path: after.path }];
  if (did === 'type') {
    const guest = guestFor(action, before.fields);
    return guest ? [{ do: 'fill', target, guest }] : [];
  }
  if (did === 'choose') return chooseOf(moment);
  if (did === 'untick' || did === 'dismiss') return [{ do: did, target }];
  return pays(target.name) || pays(target.text) ? [] : [{ do: 'click', target, ...reachOf(moment) }];
};

const momentsIn = (observations: readonly Observation[]): Moment[] =>
  observations.flatMap((after, index) => {
    const before = observations[index - 1];
    // How the shopper came to the first page is said by the address it opens with.
    return before ? after.actions.map((action) => ({ action, before, after })) : [];
  });

/** A phone code cannot be typed by the runner, so everything from there on was recorded by hand. */
const byHand = (observations: readonly Observation[]): Pick<ReplayScript, 'byHand'> => {
  const from = observations.findIndex(({ stage }) => stage === 'otp');
  if (from < 0) return {};
  const days = new Map(observations.slice(from).map(({ stage, at }) => [stage, at.slice(0, 10)]));
  return { byHand: [...days].map(([stage, day]) => ({ stage, day })) };
};

const isSame = (left: ReplayStep, right: ReplayStep | undefined) => JSON.stringify(left) === JSON.stringify(right);

export const replayOf = ({ site, purpose, observations }: Journey, pays: Pays): ReplayScript => {
  const [first] = observations;
  const steps: ReplayStep[] = [
    { do: 'open', path: first?.path ?? '/' },
    ...momentsIn(observations).flatMap((moment) => stepsFor(moment, pays)),
  ];
  // A field that was typed in twice is filled once.
  const once = steps.filter((step, index) => step.do !== 'fill' || !isSame(step, steps[index + 1]));
  return replayScript.parse({ schema: 1, site, purpose, steps: once.slice(0, MOST_STEPS), ...byHand(observations) });
};

/** The usual name for a purchase, and one of its own for each other journey. */
export const replayName = (purpose: Journey['purpose']): string =>
  purpose === 'purchase' ? 'journey.json' : `journey-${purpose}.json`;
