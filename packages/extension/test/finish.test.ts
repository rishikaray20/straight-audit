import { paysWhenPressed } from '@straight-audit/capture';
import {
  type Notice,
  type Observation,
  replayScript,
  type ShopperAction,
  type TimerReading,
} from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { makeJourney, makeObservation, PAGE } from '../../core/test/fixtures/index.ts';
import { type Earlier, placeRecording, type Recorded } from '../src/finish/audit.ts';
import { isShort, purposeOf } from '../src/finish/purpose.ts';
import { replayName, replayOf } from '../src/finish/replay.ts';
import { SHOP } from './fake-host.ts';

const steps = (...stages: Observation['stage'][]) => stages.map((stage, seq) => makeObservation(seq, stage));
const reading = (input: Partial<TimerReading> = {}): TimerReading => ({
  ...{ id: 't1', timer: 'Ends in #:#', condition: 'first-visit', path: '/product', visit: 'v1', shiftMs: 0 },
  ...{ seenAt: '2026-12-23T10:00:00.000Z', remainingMs: 600_000, text: 'Ends in 10:00', origin: PAGE },
  ...input,
});
const recorded = (observations: Observation[], input: Partial<Recorded> = {}): Recorded => ({
  ...{ id: 'j-new', site: SHOP, startedAt: '2026-12-24T10:00:00.000Z', finishedAt: '2026-12-24T10:05:00.000Z' },
  ...{ count: observations.length, observations, readings: [] },
  ...input,
});

describe('the kind of journey', () => {
  test.each([
    [['product', 'cart', 'payment'], 'purchase'],
    [['subscribe', 'cart'], 'purchase'],
    [['account', 'product', 'address', 'payment'], 'purchase'],
    [['other', 'subscribe', 'payment'], 'subscribe'],
    [['subscribe', 'account'], 'subscribe'],
    [['subscribe', 'cancel'], 'cancel'],
    [['account', 'subscribe', 'subscribe'], 'cancel'],
    [['account', 'address', 'address'], 'cancel'],
    [['other', 'product'], 'purchase'],
  ] as const)('%s is a %s', (stages, purpose) => {
    expect(purposeOf(steps(...stages))).toBe(purpose);
  });

  const selling = (kind: Notice['kind'], ...stages: Observation['stage'][]) =>
    steps(...stages).map((step) => ({
      ...step,
      notices: [{ id: `${step.id}.n1`, kind, text: 'Every month', origin: PAGE }],
    }));
  test('is joining a plan when a page without a bag says what it costs every month', () => {
    expect(purposeOf(selling('recurring', 'product', 'payment'))).toBe('subscribe');
    expect(purposeOf(selling('trial', 'other', 'other'))).toBe('subscribe');
    expect(purposeOf(selling('recurring', 'product', 'address'))).toBe('purchase');
    expect(purposeOf(selling('delivery-later', 'product', 'payment'))).toBe('purchase');
  });

  test('is too short when nothing can have changed, which on one page only joining or leaving can', () => {
    const [first, second] = selling('trial', 'other', 'other');
    const samePage = { path: '/club' };
    expect(isShort([{ ...first, ...samePage }] as Observation[])).toBe(true);
    expect(isShort([first, second].map((step) => ({ ...step, ...samePage })) as Observation[])).toBe(false);
    expect(isShort(steps('product', 'product').map((step) => ({ ...step, path: '/kurta' })))).toBe(true);
    expect(isShort(steps('product', 'cart'))).toBe(false);
  });
});

describe('the audit a recording belongs to', () => {
  const purchase = makeJourney(steps('product', 'cart'), { id: 'j-old', site: SHOP, timerReadings: [reading()] });
  const old: Earlier = { id: 'j-old', site: SHOP, dossier: { purchase, answers: [] } };

  test('is a new one for a shop that is not on the shelf', () => {
    const other: Earlier = { ...old, site: 'https://other.example.in' };
    const audit = placeRecording(recorded(steps('product', 'cart')), [other]);
    expect(audit).toMatchObject({ id: 'j-new', dossier: { purchase: { id: 'j-new' }, answers: [] } });
  });

  test('is the one that has no journey of its kind yet', () => {
    const audit = placeRecording(recorded(steps('account', 'cancel')), [old]);
    expect(audit?.id).toBe('j-old');
    expect(audit?.dossier).toMatchObject({ purchase: { id: 'j-old' }, cancel: { id: 'j-new', purpose: 'cancel' } });
  });

  test('is a new one for a second purchase, which takes the countdowns of the first along', () => {
    const later = reading({ visit: 'v2', seenAt: '2026-12-24T10:00:00.000Z' });
    const audit = placeRecording(recorded(steps('product', 'cart'), { readings: [later] }), [old]);
    expect(audit?.id).toBe('j-new');
    expect(audit?.dossier.purchase?.timerReadings.map(({ condition }) => condition)).toEqual([
      'first-visit',
      'another-day',
    ]);
  });

  test('is the same one when only a countdown was looked at again', () => {
    const later = reading({ visit: 'v2', seenAt: '2026-12-24T10:00:00.000Z' });
    const audit = placeRecording(recorded(steps('product'), { readings: [later] }), [old]);
    expect(audit?.id).toBe('j-old');
    expect(audit?.dossier.purchase?.timerReadings).toHaveLength(2);
    expect(audit?.dossier.purchase?.observations).toHaveLength(2);
  });

  test('is none for a trip that was too short', () => {
    expect(placeRecording(recorded(steps('product')), [old])).toBeNull();
    expect(placeRecording(recorded(steps('product')), [])).toBeNull();
  });

  test('says how many observations there were, so that a missing one is noticed', () => {
    const audit = placeRecording(recorded(steps('product', 'cart'), { count: 3 }), []);
    expect(audit?.dossier.purchase?.finished?.observations).toBe(3);
  });
});

describe('the steps for the runner', () => {
  const act = (did: ShopperAction['did'], name: string, input: Partial<ShopperAction> = {}): ShopperAction => ({
    ...{ id: 'o1.a1', did, at: '2026-12-23T10:00:00.000Z', target: { role: 'button', name, text: name, css: '#x' } },
    ...input,
  });
  const field = (label: string, asks: Observation['fields'][number]['asks']) =>
    ({ id: 'o1.f1', label, asks, required: true }) as Observation['fields'][number];

  test('repeat what was pressed, fill in a made-up guest, and stop before paying', () => {
    const observations = [
      makeObservation(0, 'product', { path: '/product' }),
      makeObservation(1, 'cart', { path: '/cart', actions: [act('click', 'Size M'), act('click', 'Add to bag')] }),
      makeObservation(2, 'address', {
        path: '/address',
        actions: [act('untick', 'Protection'), act('dismiss', 'Not now'), act('click', 'Go on')],
        fields: [
          field('Your name', 'name'),
          field('State', 'address'),
          field('City', 'address'),
          field('Road', 'address'),
        ],
      }),
      makeObservation(3, 'payment', {
        path: '/payment',
        actions: [
          act('type', 'Your name'),
          act('type', 'Your name'),
          act('choose', 'State', { about: '\u2022\u2022\u2022' }),
          act('type', 'City'),
          act('type', 'Road'),
          act('type', 'A note for the tailor'),
          act('choose', 'Saved address', { about: '\u2022\u2022\u2022' }),
          act('choose', 'Express delivery'),
          act('click', 'Go on'),
        ],
      }),
      makeObservation(4, 'done', { actions: [act('click', 'Pay \u20b91,328')] }),
    ];
    const script = replayOf(makeJourney(observations, { site: SHOP }), paysWhenPressed);
    const short = script.steps.map((step) => {
      if (step.do === 'open') return `open ${step.path}`;
      const extra = step.do === 'fill' ? ` with ${step.guest}` : step.do === 'click' ? ` to ${step.reach ?? ''}` : '';
      return `${step.do} ${step.target.name}${extra}`;
    });
    expect(short).toEqual([
      'open /product',
      'click Size M to ',
      'click Add to bag to cart',
      'untick Protection',
      'dismiss Not now',
      'click Go on to address',
      'fill Your name with name',
      'fill State with state',
      'fill City with city',
      'fill Road with address',
      'choose Express delivery',
      'click Go on to payment',
    ]);
    expect(script.byHand).toBeUndefined();
    expect(replayScript.parse(script)).toEqual(script);
  });

  test('name the steps after a phone code, which nobody but a person can do', () => {
    const observations = [
      makeObservation(0, 'cart'),
      makeObservation(1, 'otp', { actions: [act('navigate', '')] }),
      makeObservation(2, 'payment', { path: '/pay', actions: [act('back', '')] }),
    ];
    const script = replayOf(makeJourney(observations), paysWhenPressed);
    expect(script.byHand).toEqual([
      { stage: 'otp', day: '2026-12-23' },
      { stage: 'payment', day: '2026-12-23' },
    ]);
    expect(script.steps.map((step) => step.do === 'open' && step.path)).toEqual(['/cart', '/otp', '/pay']);
  });

  test('have a file for each journey', () => {
    expect([replayName('purchase'), replayName('cancel')]).toEqual(['journey.json', 'journey-cancel.json']);
  });
});
