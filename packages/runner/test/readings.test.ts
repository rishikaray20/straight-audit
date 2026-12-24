import type { Journey, Observation, Paise } from '@straight-audit/core';
import { describe, expect, test } from 'vitest';
import { SIX_HOURS, shiftAfter, waitAfter } from '../src/timers/gaps.ts';
import { earlierReadings, numbered } from '../src/timers/history.ts';
import { type Draft, nameOfTimer } from '../src/timers/reading.ts';

const MINUTE = 60_000;
const draft = (over: Partial<Draft> = {}): Draft => ({
  timer: 'Ends in #',
  path: '/p',
  condition: 'first-visit',
  visit: 'v1',
  seenAt: '2026-12-01T06:00:00.000Z',
  shiftMs: 0,
  remainingMs: 30 * MINUTE,
  text: 'Ends in 30:00',
  origin: { from: 'page' },
  ...over,
});

test.each([
  ['Sale ends in 02:14:59', 'Sale ends in 13:09'],
  ['Ends in 1h 02m 03s', 'Ends in 59m 03s'],
  ['Offer 2 hours 5 minutes left', 'Offer 4 minutes left'],
  ['ऑफ़र 1 घंटे 05 मिनट 02 सेकंड में खत्म', 'ऑफ़र 0 घंटे 00 मिनट 41 सेकंड में खत्म'],
])('"%s" and "%s" are the same countdown', (early, late) => expect(nameOfTimer(early)).toBe(nameOfTimer(late)));

test('two countdowns with other words stay two', () =>
  expect(nameOfTimer('Bag held for 10:00')).not.toBe(nameOfTimer('Sale ends in 10:00')));

describe('time between two looks', () => {
  test('is just more than the detectors allow for', () => {
    expect(waitAfter(draft())).toBe(7000);
    expect(waitAfter(draft({ text: 'Ends in 12 min' }))).toBe(66_000);
  });
  test('is not waited for when only hours are shown', () =>
    expect(waitAfter(draft({ text: 'Ends in 5 hours' }))).toBeNull());
  test('the second clock is set later, and never past half of what is left', () => {
    expect(shiftAfter(draft({ remainingMs: SIX_HOURS }))).toBe(10 * MINUTE + 6000);
    expect(shiftAfter(draft({ remainingMs: 4 * MINUTE }))).toBe(2 * MINUTE);
    expect(shiftAfter(draft({ remainingMs: 4 * SIX_HOURS, text: 'Ends in 24 hours' }))).toBe(120 * MINUTE + 6000);
  });
});

describe('packs of earlier days', () => {
  const journey = (seenAt: string, over: Partial<Journey> = {}): Journey => ({
    ...{ schema: 1, id: 'j1', purpose: 'purchase', site: 'https://shop.example.in', startedAt: seenAt, finished: null },
    observations: [] as Observation[],
    timerReadings: numbered([
      draft({ seenAt }),
      draft({ seenAt, condition: 'reload' }),
      draft({ seenAt, timer: 'Another #' }),
    ]),
    ...over,
  });
  const today = {
    site: 'https://shop.example.in',
    purpose: 'purchase',
    today: [draft({ price: 100 as Paise })],
  } as const;

  test('add one reading a day of each countdown seen today, the oldest first', () => {
    const readings = earlierReadings(
      [[journey('2026-12-03T06:00:00.000Z')], [journey('2026-12-02T06:00:00.000Z')]],
      today,
    );
    expect(readings.map(({ condition, visit, seenAt }) => [condition, visit, seenAt.slice(0, 10)])).toEqual([
      ['another-day', 'earlier-2', '2026-12-02'],
      ['another-day', 'earlier-1', '2026-12-03'],
    ]);
  });
  test('of another shop or another kind of journey add nothing', () => {
    const at = '2026-12-02T06:00:00.000Z';
    expect(earlierReadings([[journey(at, { site: 'https://other.example.in' })]], today)).toEqual([]);
    expect(earlierReadings([[journey(at, { purpose: 'cancel' })]], today)).toEqual([]);
  });
});
