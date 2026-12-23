import type { Evidence, Observation } from '../contract/index.ts';
import { type Draft, defineDetector, quote } from './define.ts';
import { measure } from './measures.ts';
import { type Place, placesOf, type Seen, seenIn } from './reading/places.ts';
import { THRESHOLDS } from './thresholds.ts';

type Notice = Observation['notices'][number];

const refsOf = (places: readonly Place[]) => places.map(({ at }) => at);

/** The last screen of the longer way, where a person can look back at what it took. */
const comparison = (
  evidence: Evidence,
  cancel: readonly Place[],
  sentence: Pick<Draft, 'say' | 'check'>,
  how: 'steps' | 'fields',
  names: readonly [string, string],
): Draft[] => {
  const subscribe = placesOf(evidence, ['subscribe']);
  const last = cancel.at(-1);
  const [first] = subscribe;
  if (!last || !first) return [];
  const toSubscribe = measure(evidence, names[0], how, refsOf(subscribe));
  const toCancel = measure(evidence, names[1], how, refsOf(cancel));
  if (toCancel.value - toSubscribe.value < THRESHOLDS.extraToCancel) return [];
  return [
    {
      strength: 'needs-eyes',
      ...sentence,
      words: {},
      measures: [toSubscribe, toCancel],
      records: [...new Set([last.at, first.at, ...refsOf(cancel)])].slice(0, 60),
      at: last.at,
      origin: { from: 'page' },
    },
  ];
};

const PAYMENT = new Set(['card', 'upi']);
const FREE_PLAN = /\b(?:plan|subscription|membership|trial|due today|total)\b|प्लान|सदस्यता/i;

/** Where the page says that the plan or the first days of it cost nothing. */
const freeSigns = (places: readonly Place[]) => [
  ...seenIn(places, 'notices').filter(({ part }) => part.kind === 'trial'),
  ...seenIn(places, 'rows').filter(({ part }) => part.amount === 0 && FREE_PLAN.test(part.label)),
];

const paymentForFree = (evidence: Evidence): Draft[] => {
  const places = placesOf(evidence, ['subscribe']);
  const [free] = freeSigns(places);
  const field = seenIn(places, 'fields').find(({ part }) => PAYMENT.has(part.asks));
  if (!free || !field) return [];
  return [
    {
      strength: 'needs-eyes',
      say: 'finding.trap.payment-for-free',
      check: 'finding.trap.payment-for-free.check',
      words: { field: quote(field.part.label) },
      measures: [],
      records: [field.ref, free.ref],
      at: field.at,
      origin: field.part.origin,
    },
  ];
};

const BY_CONTACT = /\b(?:call|phone|ring|write to|e-?mail|visit|contact|speak to|chat with)\b|फोन|फ़ोन|कॉल|संपर्क|ईमेल/i;

/** Cancelling that has to go through a person is not as easy as subscribing was. */
const byContact = (cancel: readonly Place[]): Draft[] =>
  seenIn(cancel, 'notices')
    .filter(({ part }: Seen<Notice>) => part.kind === 'cancel-help' && BY_CONTACT.test(part.text))
    .slice(0, 1)
    .map(({ part, ref, at }) => ({
      strength: 'needs-eyes',
      say: 'finding.trap.contact',
      check: 'finding.trap.contact.check',
      words: { notice: quote(part.text) },
      measures: [],
      records: [ref],
      at,
      origin: part.origin,
    }));

export const subscriptionTrap = defineDetector({
  pattern: 'subscription-trap',
  requires: [
    'recording-finished',
    'recording-whole',
    'subscribe-recorded',
    'cancel-recorded',
    'controls-read',
    'dialogs-read',
    'fields-read',
    'frames-readable',
  ],
  look: (evidence) => {
    const cancel = placesOf(evidence, ['cancel']);
    const steps = { say: 'finding.trap.steps', check: 'finding.trap.steps.check' } as const;
    const fields = { say: 'finding.trap.fields', check: 'finding.trap.fields.check' } as const;
    return [
      ...comparison(evidence, cancel, steps, 'steps', ['subscribeSteps', 'cancelSteps']),
      ...comparison(evidence, cancel, fields, 'fields', ['subscribeFields', 'cancelFields']),
      ...paymentForFree(evidence),
      ...byContact(cancel),
    ];
  },
});
