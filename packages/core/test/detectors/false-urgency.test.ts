import { describe, expect, test } from 'vitest';
import type { TimerReading } from '../../src/index.ts';
import { PAGE, rupees } from '../fixtures/index.ts';
import { checks, look, offer, planOf, productTimer, purchaseWith, reading, told } from './helpers.ts';

const withTimer = (...timerReadings: TimerReading[]) =>
  purchaseWith({ product: { offer, timers: [productTimer] } }, { timerReadings });
const find = (...readings: TimerReading[]) => look('false-urgency', withTimer(...readings));
const first = reading('t1', 'first-visit', { left: 600, price: rupees(1299) });
const HOUR = 3600;
const DAY = 24 * HOUR;

describe('a timer whose deadline moves', () => {
  test('is found when a fresh visit starts it again', () => {
    const findings = find(first, reading('t2', 'fresh-profile', { after: 120, left: 600, visit: 'v2' }));
    expect(told(findings)).toEqual(['found: This timer restarted at 10:00 on a fresh visit.']);
    expect(findings[0]).toMatchObject({ at: 'o1', records: ['t1', 't2'] });
    expect(findings[0]?.measures).toContainEqual({
      name: 'moved',
      unit: 'ms',
      value: 120_000,
      how: 'deadline-shift',
      from: ['t1', 't2'],
    });
  });
  test('is found when a reload starts it again', () => {
    const reload = reading('t2', 'reload', { after: 30, left: 600 });
    expect(told(find(first, reload))).toEqual(['found: This timer restarted at 10:00 when the page was reloaded.']);
  });
  test('is found on a later visit in the same browser', () => {
    const later = reading('t2', 'first-visit', { after: 300, left: 600, visit: 'v2' });
    expect(find(first, later)[0]?.say).toBe('finding.urgency.restarted');
    const nextHour = reading('t2', 'first-visit', { after: HOUR, left: 600, visit: 'v2' });
    expect(find(first, nextHour)[0]?.say).toBe('finding.urgency.restarted');
  });
  test('a reload is compared with the visit it belongs to', () => {
    const fresh = reading('t2', 'fresh-profile', { after: 120, left: 600, visit: 'v2' });
    const reload = reading('t3', 'reload', { after: 150, left: 570, visit: 'v2' });
    expect(find(first, fresh, reload).map(({ say }) => say)).toEqual(['finding.urgency.restarted']);
  });
});

describe('a timer that is fixed', () => {
  test.each([
    ['worked out in the browser', reading('t2', 'fresh-profile', { after: 20, shift: 300, left: 280, visit: 'v2' })],
    [
      'sent by the server, which the browser clock does not move',
      reading('t2', 'fresh-profile', { after: 20, shift: 300, left: 580, visit: 'v2' }),
    ],
    [
      'a few seconds out because the page was slow',
      reading('t2', 'fresh-profile', { after: 60, left: 544, visit: 'v2' }),
    ],
    [
      'a new sale after the last one ended',
      reading('t2', 'first-visit', { after: 2 * HOUR, left: 5 * HOUR, visit: 'v2' }),
    ],
    [
      'a countdown that shows only hours',
      reading('t2', 'fresh-profile', { after: 40 * 60, left: 600, visit: 'v2', text: 'Ends in 2 hours' }),
    ],
  ])('%s', (_name, second) => {
    expect(find(first, second)).toEqual([]);
  });
  test('timers with the same words on two pages are two timers', () => {
    expect(find(first, reading('t2', 'fresh-profile', { after: 120, left: 7200, path: '/sale' }))).toEqual([]);
  });
});

describe('a sale that ends again and again', () => {
  const onDay = (id: string, day: number, input: Partial<TimerReading> = {}) =>
    reading(id, day === 0 ? 'first-visit' : 'another-day', {
      after: day * DAY,
      left: (3 + day) * HOUR,
      visit: id,
      ...input,
    });

  test('is found once it has ended on two days and still runs', () => {
    const findings = find(onDay('t1', 0), onDay('t2', 1), onDay('t3', 2));
    expect(told(findings)).toEqual(['found: This sale has ended on 2 different days and is still on.']);
    expect(findings[0]?.records).toEqual(['t1', 't2']);
  });
  test.each([
    ['one end and one new sale', [onDay('t1', 0), onDay('t2', 1)]],
    [
      'a sale of three days',
      [reading('t1', 'first-visit', { left: 3 * DAY }), reading('t2', 'another-day', { after: DAY, left: 2 * DAY })],
    ],
    [
      'two ends on one day',
      [
        reading('t1', 'first-visit', { left: 60 }),
        reading('t2', 'another-day', { after: 200, left: 90 }),
        reading('t3', 'another-day', { after: 400, left: 30 }),
      ],
    ],
    [
      'the daily time to order by',
      [0, 1, 2].map((day) => onDay(`t${day + 1}`, day, { text: 'Order within 03:00:00 for delivery tomorrow' })),
    ],
  ])('is not %s', (_name, readings) => {
    expect(find(...readings).filter(({ say }) => say === 'finding.urgency.many-days')).toEqual([]);
  });
});

describe('what happens at zero', () => {
  const zero = (left: number | null, price?: number) =>
    reading('t2', 'past-zero', { after: 5, shift: 601, left, ...(price !== undefined && { price: rupees(price) }) });

  test('is only something to look at, never found', () => {
    expect(told(find(first, zero(0, 1299)))).toEqual(['needs-eyes: The timer reached zero and nothing changed.']);
    expect(told(find(first, zero(null, 1299)))).toEqual([
      'needs-eyes: The timer reached zero and went away. No change in the price was seen.',
    ]);
    expect(told(find(first, zero(null)))).toHaveLength(1);
    expect(checks(find(first, zero(0, 1299)))[0]).toContain('not the server clock');
  });
  test('says nothing when a cut-off for today went away', () => {
    const cutOff = { ...first, text: 'Order in 10:00 for dispatch today' };
    expect(find(cutOff, zero(null, 1299))).toEqual([]);
    expect(find(cutOff, zero(0, 1299))).toHaveLength(1);
  });
  test('says nothing when the price did change, or when neither was seen', () => {
    expect(find(first, zero(null, 1499))).toEqual([]);
    expect(find(first, zero(595))).toEqual([]);
  });
  /** Five minutes on, the page has five minutes less to go, so it goes by the clock that was moved. */
  const forward = reading('t2', 'clock-forward', { after: 3, shift: 300, left: 297 });
  const again = (input: Partial<TimerReading> = {}, middle = forward) =>
    find(first, middle, reading('t3', 'past-zero', { after: 5, shift: 640, left: 598, price: rupees(1299), ...input }));

  test('is found when the same countdown begins again', () => {
    const findings = again();
    expect(told(findings)).toEqual(['found: The timer reached zero and started again at 09:58.']);
    expect(findings[0]?.records).toEqual(['t2', 't3']);
    // Looked at just after the end, as with a sale that ends every midnight.
    const midnight = again({ shiftMs: 596_000, seenAt: new Date(Date.parse(first.seenAt) + 601_000).toISOString() });
    expect(midnight[0]?.say).toBe('finding.urgency.again');
    expect(checks(findings)[0]).toContain('runs out');
  });
  test('is a question when no price was seen, since something else may be on sale', () => {
    const noPrice = reading('t1', 'first-visit', { left: 600 });
    const findings = find(noPrice, forward, reading('t3', 'past-zero', { after: 5, shift: 640, left: 598 }));
    expect(told(findings)).toEqual(['needs-eyes: The timer reached zero and started again at 09:58.']);
  });
  test('has not begun again when a new price began, when it comes round every day, or when a server counts', () => {
    const say = 'finding.urgency.again';
    const server = reading('t2', 'clock-forward', { after: 3, shift: 300, left: 597 });
    expect(again({ price: rupees(1499) })).toEqual([]);
    expect(again({ text: 'Order within 09:58 for delivery tomorrow' }).map((one) => one.say)).not.toContain(say);
    expect(again({ remainingMs: 595_000 }, server).map((one) => one.say)).not.toContain(say);
  });
  test('is left out when the deadline is already known to move', () => {
    const fresh = reading('t3', 'fresh-profile', { after: 120, left: 600, visit: 'v2' });
    expect(find(first, zero(0, 1299), fresh)).toHaveLength(1);
  });
});

test('digits that never move are a claim and not a countdown', () => {
  const still = (id: string, condition: TimerReading['condition'], after: number, visit = 'v2') =>
    reading(id, condition, { after, left: 600, visit });
  const looks = [first, still('t2', 'fresh-profile', 120), still('t3', 'reload', 200)];
  expect(told(find(...looks, still('t4', 'past-zero', 900)))).toEqual([
    'needs-eyes: The page says \u201cEnds in 10:00\u201d. Do you hold records for this?',
  ]);
  // One that starts again on each load looks the same after each load. It is the open page that tells them apart.
  const restarted = find(...looks, reading('t4', 'past-zero', { after: 900, left: 0, visit: 'v2' }));
  expect(restarted.map(({ strength }) => strength)).toContain('found');
});

test('each claim is a question, once, whatever number it shows today', () => {
  const claim = (id: string, text: string) => ({ id, kind: 'viewers' as const, text, origin: PAGE });
  const purchase = purchaseWith({
    product: { offer, claims: [claim('o1.m1', '12 people are looking at this')] },
    cart: { claims: [claim('o2.m1', '14 people are looking at this')] },
  });
  expect(told(look('false-urgency', purchase))).toEqual([
    'needs-eyes: The page says \u201c12 people are looking at this\u201d. Do you hold records for this?',
  ]);
});

test('a timer is shown on the page it was read on, or the nearest thing there is', () => {
  const fresh = reading('t2', 'fresh-profile', { after: 120, left: 600, visit: 'v2' });
  const at = (purchase: ReturnType<typeof withTimer>) => look('false-urgency', purchase)[0]?.at;
  expect(at(purchaseWith({}, { timerReadings: [first, fresh] }))).toBe('o1');
  const elsewhere = [first, fresh].map((one) => ({ ...one, path: '/elsewhere' }));
  expect(at(purchaseWith({}, { timerReadings: elsewhere }))).toBe('o1');
  expect(at({ ...purchaseWith({}, { timerReadings: [first, fresh] }), observations: [] })).toBe('t1');
  const plan = { ...planOf('subscribe', [{}]), timerReadings: elsewhere };
  expect(look('false-urgency', { subscribe: plan })[0]).toMatchObject({
    at: 'subscribe:o1',
    records: ['subscribe:t1', 'subscribe:t2'],
  });
});
