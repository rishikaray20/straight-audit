import { describe, expect, test } from 'vitest';
import { unmet } from '../src/detectors/requirements.ts';
import {
  type Control,
  type Dossier,
  evidenceOf,
  type Journey,
  LIST_LIMIT,
  OBSERVATION_LIMIT,
  type Observation,
  REQUIREMENTS,
  type RequirementId,
  THRESHOLDS,
} from '../src/index.ts';
import {
  action,
  control,
  dialog,
  journeyOf,
  notice,
  offer,
  planOf,
  productTimer,
  purchaseWith,
  reading,
  total,
} from './detectors/helpers.ts';
import { demoJourney, makeJourney, makeObservation, rupees } from './fixtures/index.ts';

const missing = (dossier: Partial<Dossier>) => unmet(REQUIREMENTS, evidenceOf({ answers: [], ...dossier }));
const check = (purchase: Journey) => missing({ purchase });
const NEVER_FROM_A_PURCHASE: RequirementId[] = ['subscribe-recorded', 'cancel-recorded', 'person-needed'];
const alsoMissing = (purchase: Journey) => check(purchase).filter((name) => !NEVER_FROM_A_PURCHASE.includes(name));
const editStep = (purchase: Journey, index: number, edit: Partial<Observation>): Journey => ({
  ...purchase,
  observations: purchase.observations.map((seen, at) => (at === index ? { ...seen, ...edit } : seen)),
});

test('a whole purchase meets everything a purchase can meet', () => {
  expect(check(demoJourney())).toEqual(NEVER_FROM_A_PURCHASE);
});

test('nothing recorded meets nothing, except what asks about something that was seen', () => {
  // Whether a journey ended is only asked of one that was recorded.
  const met = ['timer-tried-twice', 'subscribe-ended', 'cancel-ended'];
  expect(missing({})).toEqual(REQUIREMENTS.filter((requirement) => !met.includes(requirement)));
  expect(check(makeJourney([]))).toContain('recording-whole');
});

describe('a collector that did not finish is a missing observation', () => {
  test.each([
    ['rows', 'totals-read'],
    ['controls', 'controls-read'],
    ['dialogs', 'dialogs-read'],
    ['fields', 'fields-read'],
    ['timers', 'timers-read'],
    ['claims', 'timers-read'],
    ['frames', 'frames-readable'],
    ['items', 'recording-whole'],
    ['notices', 'recording-whole'],
  ] as const)('%s at one step', (collector, requirement) => {
    const { ran } = makeObservation(0, 'cart');
    const blind = editStep(demoJourney(), 2, { ran: ran.filter((name) => name !== collector) });
    expect(alsoMissing(blind)).toEqual([requirement]);
  });
  test('a list as long as the limit was probably cut', () => {
    const notices = Array.from({ length: LIST_LIMIT }, (_, index) => ({
      id: `o3.n${index}`,
      kind: 'sponsored' as const,
      text: 'Sponsored',
      origin: { from: 'page' as const },
    }));
    expect(alsoMissing(editStep(demoJourney(), 2, { notices }))).toEqual(['recording-whole']);
  });
});

test('a request that was closed more often than it was seen came back while nobody looked', () => {
  const no = (id: string) => action(id, 'dismiss', 'No thanks');
  const asked = editStep(demoJourney(), 1, { dialogs: [dialog('o2.d1', 'offer', 'Our letter?')] });
  expect(alsoMissing(editStep(asked, 2, { actions: [no('o3.a1')] }))).toEqual([]);
  expect(alsoMissing(editStep(asked, 2, { actions: [no('o3.a1'), no('o3.a2')] }))).toEqual(['dialogs-read']);
  expect(alsoMissing(editStep(demoJourney(), 2, { actions: [no('o3.a1')] }))).toEqual(['dialogs-read']);
});

describe('a recording is whole only when nothing is missing', () => {
  const steps = (count: number) =>
    makeJourney(Array.from({ length: count }, (_, seq) => makeObservation(seq, 'other')));
  test.each([
    ['a gap in the order', editStep(demoJourney(), 2, { seq: 3 })],
    ['an observation missing from the end', { ...demoJourney(), observations: demoJourney().observations.slice(0, 3) }],
    ['a count that is too low', { ...demoJourney(), finished: { at: '2026-12-23T10:05:00.000Z', observations: 3 } }],
    ['two observations with one id', editStep(demoJourney(), 2, { id: 'o2' })],
    ['as many observations as can be kept', steps(OBSERVATION_LIMIT)],
  ])('%s', (_name, journey) => {
    expect(check(journey)).toContain('recording-whole');
  });
  test('one below the limit is whole', () => {
    expect(check(steps(OBSERVATION_LIMIT - 1))).not.toContain('recording-whole');
  });
  test('an unfinished one is neither finished nor whole', () => {
    expect(alsoMissing({ ...demoJourney(), finished: null })).toEqual(['recording-finished', 'recording-whole']);
  });
});

describe('each step of the way', () => {
  test('a journey that stops at the phone code never reached payment', () => {
    const { observations } = demoJourney();
    const stopped = makeJourney([...observations.slice(0, 3), makeObservation(3, 'otp')]);
    expect(alsoMissing(stopped)).toEqual(['payment-seen']);
  });
  test('a product page seen only after the bag does not give the first price', () => {
    const late = journeyOf([
      { stage: 'cart', rows: [total(1299)] },
      { stage: 'product', offer },
      { stage: 'payment', rows: [total(1299)] },
    ]);
    expect(alsoMissing(late)).toEqual(['product-seen']);
    expect(alsoMissing(journeyOf([{ stage: 'product', offer }]))).toEqual(['cart-seen', 'payment-seen']);
  });
  test('the bag and the payment step need a total', () => {
    expect(alsoMissing(purchaseWith({ cart: { rows: [] } }))).toEqual(['totals-read']);
    expect(alsoMissing(purchaseWith({ address: { rows: [] } }))).toEqual([]);
  });
});

test('a bag too long to follow counts as unread', () => {
  const bagOf = (count: number) => {
    const lines = Array.from({ length: count }, (_, index) => ({
      label: `Tea towel ${index}`,
      amount: rupees(1),
      region: 'cart-line' as const,
    }));
    return alsoMissing(purchaseWith({ cart: { rows: [...lines, total(count)] } }));
  };
  expect([bagOf(THRESHOLDS.bagLines), bagOf(THRESHOLDS.bagLines + 1)]).toEqual([[], ['totals-read']]);
});

describe('frames that could not be read', () => {
  const framed = (...covers: number[]) =>
    editStep(demoJourney(), 3, {
      frames: covers.map((share) => ({
        origin: 'http://localhost:4601',
        rect: { x: 0, y: 0, w: 10, h: 10 },
        covers: share,
        readable: false,
      })),
    });
  test.each([
    [[60], ['frames-readable']],
    [[9], []],
    [[5, 5], ['frames-readable']],
  ])('covering %s percent', (covers, expected) => {
    expect(alsoMissing(framed(...covers))).toEqual(expected);
  });
});

describe('a timer has been tested when a second visit settled it', () => {
  const first = reading('t1', 'first-visit', { left: 600 });
  const second = reading('t2', 'fresh-profile', { after: 60, left: 540, visit: 'v2' });
  const withReadings = (...timerReadings: Journey['timerReadings']) =>
    alsoMissing(purchaseWith({ product: { offer, timers: [productTimer] } }, { timerReadings }));

  test.each([
    ['a fixed end on a second visit', [first, second]],
    ['a moved end on a second visit', [first, { ...second, remainingMs: 600_000 }]],
    [
      'a fixed end on another day',
      [reading('t1', 'first-visit', { left: 200_000 }), reading('t2', 'another-day', { after: 86_400, left: 113_600 })],
    ],
  ])('%s', (_name, readings) => {
    expect(withReadings(...readings)).toEqual([]);
  });
  test.each([
    ['no reading at all', []],
    ['one reading', [first]],
    // Two readings used to be enough. Taken in the same moment they show the same thing for a false timer.
    ['two readings in one moment', [first, reading('t2', 'fresh-profile', { after: 1, left: 599, visit: 'v2' })]],
    ['a reload only', [first, { ...second, condition: 'reload' as const }]],
    [
      'another day with another end, which may be a new sale',
      [reading('t1', 'first-visit', { left: 3600 }), reading('t2', 'another-day', { after: 86_400, left: 3600 })],
    ],
    ['readings from another page', [first, second].map((one) => ({ ...one, path: '/sale' }))],
  ])('not by %s', (_name, readings) => {
    expect(withReadings(...readings)).toEqual(['timer-tried-twice']);
  });
  test('two timers on one page need two tests', () => {
    const two = [productTimer, { ...productTimer, id: 'o1.t2', text: 'Reserved for 05:00' }];
    const purchase = purchaseWith({ product: { offer, timers: two } }, { timerReadings: [first, second] });
    expect(alsoMissing(purchase)).toEqual(['timer-tried-twice']);
    const other = [first, second].map((one, index) => ({ ...one, id: `t${index + 3}`, timer: 'reserved for' }));
    expect(alsoMissing({ ...purchase, timerReadings: [first, second, ...other] })).toEqual([]);
  });
  test('two clocks under one name are never settled, and one clock drawn twice is', () => {
    const beside = (remainingMs: number) => {
      const twin = { ...productTimer, id: 'o1.t2', remainingMs };
      const timers = [productTimer, twin];
      return alsoMissing(purchaseWith({ product: { offer, timers } }, { timerReadings: [first, second] }));
    };
    expect(beside(productTimer.remainingMs + 90_000)).toEqual(['timer-tried-twice']);
    expect(beside(productTimer.remainingMs + 1000)).toEqual([]);
  });
});

test('a subscription and a cancellation have to reach the page they are about', () => {
  const plan = (purpose: 'subscribe' | 'cancel') => planOf(purpose, [{}]);
  expect(missing({ purchase: demoJourney(), subscribe: plan('subscribe'), cancel: plan('cancel') })).toEqual([
    'person-needed',
  ]);
  const lost = (purpose: 'subscribe' | 'cancel') => ({
    ...plan(purpose),
    observations: [makeObservation(0, 'account')],
  });
  expect(missing({ subscribe: lost('subscribe'), cancel: lost('cancel') })).toEqual(
    expect.arrayContaining(['subscribe-recorded', 'cancel-recorded']),
  );
});

describe('a plan has to be followed to where it begins or ends', () => {
  const ended = (cancel: Parameters<typeof planOf>[1]) =>
    !missing({ cancel: planOf('cancel', cancel) }).includes('cancel-ended');
  const joined = (subscribe: Parameters<typeof planOf>[1]) =>
    !missing({ subscribe: planOf('subscribe', subscribe) }).includes('subscribe-ended');
  const button = (kind: Control['kind'], text: string) => ({ controls: [control('o1.c1', kind, text)] });

  test('a button that leaves is not yet the end, because nobody saw what comes after it', () => {
    expect(ended([{ stage: 'cancel', ...button('next', 'Cancel membership') }])).toBe(false);
    expect(ended([{ stage: 'cancel' }, { stage: 'done' }])).toBe(true);
  });
  test('a page that sends the shopper to a person is as far as anybody can go', () => {
    const help = (text: string) => [{ stage: 'account' as const, notices: [notice('o1.n1', 'cancel-help', text)] }];
    expect(ended(help('To cancel, ring us on a working day'))).toBe(true);
    expect(ended(help('Cancel any time'))).toBe(false);
  });
  test('joining goes as far as the money, or begins without any', () => {
    expect(joined([{ stage: 'subscribe', ...button('next', 'See the plans') }])).toBe(false);
    expect(joined([{ stage: 'subscribe', ...button('pay', 'Pay and join') }])).toBe(true);
    expect(joined([{ stage: 'subscribe' }, { stage: 'done' }])).toBe(true);
  });
});
