import { expect, test } from 'vitest';
import { unmet } from '../src/detectors/requirements.ts';
import { type Journey, REQUIREMENTS, readLedger } from '../src/index.ts';
import { demoJourney, makeJourney, makeObservation, PAGE } from './fixtures/index.ts';

const check = (purchase?: Journey) =>
  unmet(REQUIREMENTS, { ...(purchase && { purchase }), answers: [], ledger: purchase ? readLedger(purchase) : null });
const NEVER_FROM_A_PURCHASE = ['subscribe-recorded', 'cancel-recorded', 'person-needed'];

test('a whole purchase meets everything a purchase can meet', () => {
  expect(check(demoJourney())).toEqual(NEVER_FROM_A_PURCHASE);
});

test('nothing recorded meets nothing, except that no timer was seen', () => {
  expect(check()).toEqual(REQUIREMENTS.filter((requirement) => requirement !== 'timer-tried-twice'));
});

test('a collector that did not finish is a missing observation', () => {
  const blind = makeJourney(demoJourney().observations.map((seen) => ({ ...seen, ran: ['rows'] })));
  expect(check(blind)).toEqual([
    'controls-read',
    'dialogs-read',
    'fields-read',
    'timers-read',
    ...NEVER_FROM_A_PURCHASE,
  ]);
});

test('a timer seen on one visit only has not been tested', () => {
  const timer = { id: 'o1.t1', text: 'Ends in 10:00', remainingMs: 600_000, origin: PAGE };
  const reading = (id: string, visit: string) => ({
    id,
    timer: 'ends in',
    path: '/product',
    condition: 'first-visit' as const,
    visit,
    seenAt: '2026-12-23T10:00:00.000Z',
    shiftMs: 0,
    remainingMs: 600_000,
    text: 'Ends in 10:00',
    origin: PAGE,
  });
  const once = makeJourney([makeObservation(0, 'product', { timers: [timer] })], {
    timerReadings: [reading('t1', 'v1')],
  });
  expect(check(once)).toContain('timer-tried-twice');
  expect(check({ ...once, timerReadings: [reading('t1', 'v1'), reading('t2', 'v2')] })).not.toContain(
    'timer-tried-twice',
  );
});
