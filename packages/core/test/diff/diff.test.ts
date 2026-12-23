import { describe, expect, test } from 'vitest';
import { diffPacks } from '../../src/diff/index.ts';
import {
  assess,
  buildPack,
  type Change,
  type Control,
  canonical,
  type Dossier,
  type Finding,
  type Journey,
  type Observation,
  type PackData,
  type PriceRow,
  type TimerReading,
} from '../../src/index.ts';
import { demoJourney, makeJourney, makeObservation, PAGE, rupees } from '../fixtures/index.ts';
import { sha256 } from '../fixtures/sha256.ts';

const pack = (dossier: Partial<Dossier>): Promise<PackData> =>
  buildPack({ dossier: { answers: [], ...dossier }, shots: [], version: '0.1.0' }, sha256);

/** Replaces the findings of a pack, to see how they are compared whatever the detectors do today. */
const withFindings = (data: PackData, findings: readonly Finding[]): PackData => ({
  ...data,
  records: data.records.map((record) =>
    record.payload.kind === 'assessment'
      ? {
          ...record,
          payload: { ...record.payload, assessment: { ...record.payload.assessment, findings: [...findings] } },
        }
      : record,
  ),
});

type Line = readonly [label: string, amount: number, input?: Partial<PriceRow>];
const rowsOf = (lines: readonly Line[]) =>
  lines.map(([label, amount, input]) => ({ label, amount: rupees(amount), ...input }));
const KURTA: Line = ['Block print kurta', 1299, { region: 'cart-line' }];
const shop = (cart: readonly Line[], payment: readonly Line[], input: Partial<Omit<Observation, 'rows'>> = {}) =>
  makeJourney([
    makeObservation(0, 'product', {
      offer: { title: 'Block print kurta', price: rupees(1299), inStock: true },
      rows: rowsOf([['Block print kurta', 1299, { region: 'product' }]]),
    }),
    makeObservation(1, 'cart', { rows: rowsOf(cart), ...input }),
    makeObservation(2, 'payment', { rows: rowsOf(payment) }),
  ]);
const sum = (lines: readonly Line[]): Line => ['Total', lines.reduce((acc, [, amount]) => acc + amount, 0)];
const bag = (...lines: readonly Line[]): Line[] => [KURTA, ...lines, sum([KURTA, ...lines])];

const brief = (changes: readonly Change[]) =>
  changes.map(({ kind, label, before, after, breaks }) => [kind, label, before, after, breaks]);
const compare = async (before: Journey, after: Journey) =>
  brief(diffPacks(await pack({ purchase: before }), await pack({ purchase: after }))).filter(
    ([kind]) => kind !== 'new-finding' && kind !== 'resolved',
  );

describe('two packs of the same shop', () => {
  test('that saw the same thing differ in nothing', async () => {
    const [before, after] = [await pack({ purchase: demoJourney() }), await pack({ purchase: demoJourney() })];
    expect(diffPacks(before, after)).toEqual([]);
  });
  test('give the same changes every time, in the order of the patterns', async () => {
    const [before, after] = [
      await pack({ purchase: shop(bag(), bag()) }),
      await pack({ purchase: shop(bag(['Cover', 99]), bag(['Cover', 99], ['Platform fee', 29])) }),
    ];
    const changes = diffPacks(before, after);
    expect(canonical(diffPacks(structuredClone(before), structuredClone(after)))).toBe(canonical(changes));
    expect([...new Set(changes.map(({ pattern }) => pattern))]).toEqual(['basket-sneaking', 'drip-pricing']);
  });
  test('may have been sealed with no assessment', async () => {
    const before = await pack({ purchase: shop(bag(), bag()) });
    const bare = { ...before, records: before.records.filter(({ payload }) => payload.kind !== 'assessment') };
    const after = await pack({ purchase: shop(bag(), bag(['Platform fee', 29])) });
    expect(brief(diffPacks(bare, after))).toContainEqual(['new-fee', 'Platform fee', undefined, 2900, false]);
  });
});

describe('the bill', () => {
  test('a new fee and a new item are named, with the row to look at', async () => {
    const before = await pack({ purchase: shop(bag(), bag()) });
    const after = await pack({ purchase: shop(bag(['Cover', 99]), bag(['Cover', 99], ['Handling fee', 29])) });
    const changes = diffPacks(before, after).filter(({ kind }) => kind.startsWith('new-') && kind !== 'new-finding');
    expect(changes).toEqual([
      {
        kind: 'new-item',
        pattern: 'basket-sneaking',
        label: 'Cover',
        breaks: false,
        after: 9900,
        unit: 'paise',
        afterRef: 'o2.r2',
      },
      {
        kind: 'new-fee',
        pattern: 'drip-pricing',
        label: 'Handling fee',
        breaks: false,
        after: 2900,
        unit: 'paise',
        afterRef: 'o3.r3',
      },
    ]);
  });
  test('a changed amount is shown both ways, whatever the row is called now', async () => {
    const before = shop(bag(['Shipping', 49]), bag(['Shipping', 49]));
    const after = shop(bag(['Delivery charges', 79]), bag(['Delivery charges', 79]));
    expect(await compare(before, after)).toEqual([['amount-changed', 'Delivery charges', 4900, 7900, false]]);
  });
  test('the last amount of each pack is compared', async () => {
    const rising = shop(bag(['Delivery', 49]), bag(['Delivery', 79]));
    expect(await compare(rising, shop(bag(['Delivery', 79]), bag(['Delivery', 79])))).toEqual([]);
  });
  test('an item with a fuller title is the same item', async () => {
    const red = (amount: number): Line[] => [
      ['Block print kurta, madder red', amount, { region: 'cart-line' }],
      ['Total', amount],
    ];
    expect(await compare(shop(bag(), bag()), shop(red(1299), red(1299)))).toEqual([]);
    expect(await compare(shop(bag(), bag()), shop(red(1399), red(1399)))).toEqual([
      ['amount-changed', 'Block print kurta, madder red', 129_900, 139_900, false],
    ]);
  });
  test('rounding and discounts are not news', async () => {
    const plain = shop(bag(), bag());
    const lines: Line[] = [KURTA, ['Coupon', 100], ['Round off', 0.4], ['Total', 1199.4]];
    const less: Line[] = [KURTA, ['Coupon', 100], ['Round off', 0.2], ['Total', 1199.2]];
    expect(await compare(plain, shop(lines, lines))).toEqual([]);
    expect(await compare(shop(lines, lines), shop(less, less))).toEqual([]);
  });
  test('a step that was never reached before cannot have a new fee', async () => {
    const short = shop(bag(), bag());
    const before = { ...short, observations: short.observations.slice(0, 2) };
    expect(await compare(before, shop(bag(), bag(['Platform fee', 29])))).toEqual([]);
  });
  test('a pack with no purchase has no bill to compare', async () => {
    const cancel = makeJourney([makeObservation(0, 'cancel')], { purpose: 'cancel' });
    const [before, after] = [await pack({ cancel }), await pack({ purchase: shop(bag(), bag()) })];
    expect(diffPacks(before, after).filter(({ kind }) => kind.startsWith('new-') && kind !== 'new-finding')).toEqual(
      [],
    );
  });
});

describe('timers', () => {
  const reading = (input: Partial<TimerReading>): TimerReading => ({
    id: 't1',
    timer: 'sale',
    path: '/product',
    condition: 'first-visit',
    visit: 'v1',
    seenAt: '2026-12-23T10:00:00.000Z',
    shiftMs: 0,
    remainingMs: 600_000,
    text: 'Ends in 10:00',
    origin: PAGE,
    ...input,
  });
  const timed = (...timerReadings: TimerReading[]): Journey => ({ ...shop(bag(), bag()), timerReadings });
  const day = 86_400_000;

  test('a deadline that moved is shown by how far it moved', async () => {
    const later = reading({ id: 't2', seenAt: '2026-12-24T10:00:00.000Z' });
    const changes = diffPacks(await pack({ purchase: timed(reading({})) }), await pack({ purchase: timed(later) }));
    expect(changes.filter(({ kind }) => kind === 'deadline-moved')).toEqual([
      {
        kind: 'deadline-moved',
        pattern: 'false-urgency',
        label: 'Ends in 10:00',
        breaks: false,
        after: day,
        unit: 'ms',
        beforeRef: 't1',
        afterRef: 't2',
      },
    ]);
  });
  test('a deadline that holds is no change, seen a day or a few seconds later', async () => {
    const same = reading({ seenAt: '2026-12-23T10:05:00.000Z', remainingMs: 285_000 });
    expect(await compare(timed(reading({})), timed(same))).toEqual([]);
  });
  test('looks under a moved clock, and looks with no countdown left, are not compared', async () => {
    const moved = reading({ shiftMs: day, seenAt: '2026-12-24T10:00:00.000Z' });
    const gone = reading({ id: 't2', remainingMs: null, seenAt: '2026-12-25T10:00:00.000Z' });
    const true_ = reading({ id: 't3' });
    expect(await compare(timed(reading({})), timed(moved, gone, true_))).toEqual([]);
  });
  test('without experiments the countdowns seen on the pages are compared', async () => {
    const page = (at: string, text = 'Sale ends in 09:58'): Journey => ({
      ...shop(bag(), bag(), { at, timers: [{ id: 'o2.t1', text, remainingMs: 598_000, origin: PAGE }] }),
    });
    expect(
      await compare(page('2026-12-23T10:00:00.000Z'), page('2026-12-23T11:00:00.000Z', 'Sale ends in 09:31')),
    ).toEqual([['deadline-moved', 'Sale ends in 09:31', undefined, 3_600_000, false]]);
    expect(
      await compare(page('2026-12-23T10:00:00.000Z'), page('2026-12-23T11:00:00.000Z', 'Offer closes 09:31')),
    ).toEqual([]);
  });
});

describe('prominence', () => {
  const button = (id: string, kind: Control['kind'], input: Partial<Control> = {}): Control => ({
    id,
    text: kind === 'accept' ? 'Add cover' : 'No thanks',
    kind,
    group: 'd1',
    rect: { x: 0, y: 0, w: 100, h: 40 },
    fontPx: 16,
    contrast: 8,
    inView: true,
    origin: PAGE,
    ...input,
  });
  const asked = (input: Partial<Control>, accept: Partial<Control> = {}) =>
    shop(bag(), bag(), { controls: [button('o2.c1', 'accept', accept), button('o2.c2', 'decline', input)] });

  test.each<readonly [string, Partial<Control>, number]>([
    ['smaller', { rect: { x: 0, y: 0, w: 50, h: 20 } }, 25],
    ['in smaller letters', { fontPx: 12 }, 75],
    ['paler', { contrast: 2 }, 25],
  ])('a refusal that became %s', async (_, input, after) => {
    expect(await compare(asked({}), asked(input))).toEqual([['prominence-changed', 'No thanks', 100, after, false]]);
  });
  test('small differences, other groups and buttons with no size are left alone', async () => {
    expect(await compare(asked({}), asked({ fontPx: 15 }))).toEqual([]);
    expect(await compare(asked({ group: 'd2' }), asked({ group: 'd2', contrast: 2 }))).toEqual([]);
    expect(await compare(asked({}), asked({}, { rect: { x: 0, y: 0, w: 0, h: 0 } }))).toEqual([]);
  });
  test('a contrast that only one pack could measure is not a change', async () => {
    expect(await compare(asked({ contrast: 2 }), asked({ contrast: null }))).toEqual([]);
    expect(await compare(asked({ contrast: null }), asked({ contrast: 2 }))).toEqual([]);
    expect(await compare(asked({}), asked({ contrast: null, fontPx: 12 }))).toEqual([
      ['prominence-changed', 'No thanks', 100, 75, false],
    ]);
  });
  test('the first look in each pack is the one compared', async () => {
    const again = (first: Journey, second: Journey): Journey => {
      const [, page] = second.observations;
      return page ? { ...first, observations: [...first.observations, { ...page, id: 'o4', seq: 3 }] } : first;
    };
    const paleLater = again(asked({}), asked({ contrast: 2 }));
    expect(await compare(asked({}), paleLater)).toEqual([]);
  });
  test('a question that was not asked before has nothing to be compared with', async () => {
    expect(await compare(shop(bag(), bag()), asked({ contrast: 2 }))).toEqual([]);
  });
});

describe('findings', () => {
  const finding = (input: Partial<Finding> = {}): Finding => ({
    id: 'drip-pricing-1',
    pattern: 'drip-pricing',
    strength: 'found',
    say: 'finding.drip.fee',
    check: 'finding.drip.fee.check',
    words: { label: 'Platform fee', step: 'the payment step' },
    measures: [{ name: 'amount', unit: 'paise', value: 2900, how: 'amount', from: ['o3.r2'] }],
    records: ['o3.r2'],
    at: 'o3',
    origin: PAGE,
    ...input,
  });
  const between = async (before: readonly Finding[], after: readonly Finding[], purchase = demoJourney()) => {
    const data = await pack({ purchase });
    return diffPacks(withFindings(data, before), withFindings(data, after));
  };

  test('only a new Found breaks', async () => {
    expect(brief(await between([], [finding()]))).toEqual([['new-finding', 'Platform fee', undefined, 2900, true]]);
    expect(brief(await between([], [finding({ strength: 'needs-eyes' })]))).toEqual([
      ['new-finding', 'Platform fee', undefined, 2900, false],
    ]);
  });
  test('new numbers, steps, amounts and ids are not a new finding', async () => {
    const renamed = finding({
      id: 'drip-pricing-7',
      words: { step: 'the bag', label: 'Platform charges' },
      measures: [],
      records: ['o2.r9'],
      at: 'o2',
    });
    expect(await between([finding()], [renamed])).toEqual([]);
    expect(
      await between([finding({ words: { claim: 'Only 3 left' } })], [finding({ words: { claim: 'Only 5 left' } })]),
    ).toEqual([]);
  });
  test('something that only needed a look and is now Found breaks, and the other way round does not', async () => {
    const maybe = finding({ strength: 'needs-eyes' });
    expect(brief(await between([maybe], [finding()]))).toEqual([
      ['new-finding', 'Platform fee', undefined, 2900, true],
    ]);
    expect(await between([finding()], [maybe])).toEqual([]);
  });
  test('a second subject of the same pattern is new, and is counted once', async () => {
    const other = finding({ id: 'drip-pricing-2', words: { label: 'Handling fee' }, measures: [] });
    const twice = finding({ ...other, id: 'drip-pricing-3' });
    expect(await between([finding()], [finding(), other, twice])).toEqual([
      { kind: 'new-finding', pattern: 'drip-pricing', label: 'Handling fee', breaks: true, afterRef: 'o3' },
    ]);
  });
  test('one that is gone is resolved when the pattern was looked at in full', async () => {
    expect(await between([finding()], [])).toEqual([
      {
        kind: 'resolved',
        pattern: 'drip-pricing',
        label: 'Platform fee',
        breaks: false,
        before: 2900,
        unit: 'paise',
        beforeRef: 'o3',
      },
    ]);
  });
  test('and is not resolved when the second journey stopped early', async () => {
    const whole = demoJourney();
    const before = withFindings(await pack({ purchase: whole }), [finding()]);
    const after = withFindings(await pack({ purchase: { ...whole, finished: null } }), []);
    expect(diffPacks(before, after).filter(({ kind }) => kind === 'resolved')).toEqual([]);
  });
  test('one that quotes nothing is known by the record it points to', async () => {
    const quiet = (records: string[]) =>
      finding({
        pattern: 'false-urgency',
        words: {},
        measures: [{ name: 'shown', unit: 'count', value: 1, how: 'count', from: [] }],
        records,
      });
    const reading: TimerReading = {
      id: 't1',
      timer: 'sale ends',
      path: '/',
      condition: 'reload',
      visit: 'v1',
      seenAt: '2026-12-23T10:00:00.000Z',
      shiftMs: 0,
      remainingMs: null,
      text: '',
      origin: PAGE,
    };
    const purchase = { ...demoJourney(), timerReadings: [reading] };
    expect(brief(await between([], [quiet(['t1'])], purchase))).toEqual([
      ['new-finding', 'sale ends', undefined, undefined, true],
    ]);
    expect(brief(await between([quiet(['t1'])], [quiet(['t1']), quiet(['nowhere'])], purchase))).toEqual([
      ['new-finding', '', undefined, undefined, true],
    ]);
  });
  test('the order its words were written in does not matter', async () => {
    const one = finding({ words: { label: 'Cover', claim: 'Only 3 left' } });
    const other = finding({ words: { claim: 'Only 3 left', label: 'Cover' } });
    expect(await between([one], [other])).toEqual([]);
  });
  test('the detectors of today agree: a fee that appears breaks once, and its removal is resolved', async () => {
    const [clean, charged] = [shop(bag(), bag()), shop(bag(), bag(['Platform fee', 29]))];
    expect(assess({ purchase: clean, answers: [] }).findings).toEqual([]);
    const [before, after] = [await pack({ purchase: clean }), await pack({ purchase: charged })];
    expect(diffPacks(before, after).filter(({ breaks }) => breaks)).toHaveLength(1);
    expect(diffPacks(after, before).map(({ kind, breaks }) => [kind, breaks])).toContainEqual(['resolved', false]);
  });
});
