// What a replay came to: the exit code, what counts as new, and the sentence for each difference.
import {
  buildPack,
  type Change,
  type Dossier,
  type Journey,
  type ReplayScript,
  type Target,
} from '@straight-audit/core';
import { sayChange } from '@straight-audit/core/copy';
import { demoJourney, makeJourney, makeObservation, rupees } from '@straight-audit/core/fixtures';
import { describe, expect, test } from 'vitest';
import { GUEST } from '../bench/lab/play-case.ts';
import type { Halt } from '../src/audit/audit.ts';
import { sha256 } from '../src/hash.ts';
import { type Outcome, outcomeOf } from '../src/outcome/outcome.ts';

const target = (over: Partial<Target>): Target => ({ role: '', name: '', text: '', css: '', ...over });
const script: ReplayScript = {
  ...{ schema: 1, site: 'https://shop.example.in', purpose: 'purchase', byHand: [{ stage: 'otp', day: '2026-12-01' }] },
  steps: [
    { do: 'open', path: '/product' },
    { do: 'click', target: target({ name: 'Add to bag' }) },
    { do: 'click', target: target({ text: 'Checkout' }) },
    { do: 'click', target: target({ css: '#next' }) },
  ],
};
const plain = makeJourney([
  makeObservation(0, 'cart', {
    rows: [
      { label: 'Kurta', amount: rupees(1299) },
      { label: 'Total', amount: rupees(1299) },
    ],
  }),
]);
const haltAt = (step: number, reason: Halt['reason'] = 'not-found'): Halt => ({
  ...{ purpose: 'purchase', script, step, reason, what: '' },
});
const packOf = (dossier: Dossier) => buildPack({ dossier, shots: [], version: '0' }, sha256);

const outcome = async (purchase: Journey, over: { before?: Journey; halts?: Halt[] } = {}): Promise<Outcome> => {
  const dossier: Dossier = { purchase, answers: [] };
  return outcomeOf({
    audit: { dossier, shots: [], halts: over.halts ?? [] },
    plan: { config: { schema: 1, hosts: ['shop.example.in'], journeys: [], guest: GUEST }, scripts: [script] },
    pack: await packOf(dossier),
    before: over.before ? await packOf({ purchase: over.before, answers: [] }) : null,
  });
};

describe('the exit code', () => {
  test('is 1 for anything found when there is nothing to compare with', async () => {
    const { exit, fresh, known, changes } = await outcome(demoJourney());
    expect({ exit, fresh: fresh.map(({ pattern }) => pattern), known, changes }).toEqual({
      exit: 1,
      fresh: ['basket-sneaking', 'drip-pricing'],
      known: [],
      changes: null,
    });
  });
  test('is 0 for what the last pack already had, and it is still listed', async () => {
    const { exit, fresh, known } = await outcome(demoJourney(), { before: demoJourney() });
    expect({ exit, fresh, known: known.map(({ pattern }) => pattern) }).toEqual({
      ...{ exit: 0, fresh: [], known: ['basket-sneaking', 'drip-pricing'] },
    });
  });
  test('is 1 for what the last pack did not have', async () => {
    const { exit, fresh, known } = await outcome(demoJourney(), { before: plain });
    expect({ exit, known }).toEqual({ exit: 1, known: [] });
    expect(fresh.map(({ says }) => says).join(' ')).toContain('Platform fee');
  });
  test('is 3 when the replay stopped, and 1 when something new was found all the same', async () => {
    expect((await outcome(plain, { halts: [haltAt(1)] })).exit).toBe(3);
    expect((await outcome(demoJourney(), { halts: [haltAt(1)] })).exit).toBe(1);
  });
});

test('a stop is told by the best name its step has', async () => {
  const names = await Promise.all(
    [0, 1, 2, 3, 9].map(async (step) => (await outcome(plain, { halts: [haltAt(step)] })).stops[0]),
  );
  expect(names.map((stop) => [stop?.step, stop?.name])).toEqual([
    [1, '/product'],
    [2, 'Add to bag'],
    [3, 'Checkout'],
    [4, '#next'],
    [10, ''],
  ]);
});

test('played steps, stages recorded by hand and readings of earlier days are counted', async () => {
  const reading = {
    ...({ id: 't1', timer: 'Ends in #', path: '/product', condition: 'first-visit', visit: 'v1', shiftMs: 0 } as const),
    ...{
      seenAt: '2026-12-23T10:00:00.000Z',
      remainingMs: 1000,
      text: 'Ends in 0:01',
      origin: { from: 'page' } as const,
    },
  };
  const timed = { ...plain, timerReadings: [reading, { ...reading, id: 't2', condition: 'another-day' as const }] };
  const { timers, journeys } = await outcome(timed, { halts: [haltAt(2)] });
  expect(timers).toEqual({ tried: 1, earlier: 1 });
  expect(journeys).toEqual([{ purpose: 'purchase', steps: 4, played: 2, byHand: script.byHand }]);
});

describe('a difference as a sentence', () => {
  const change = (over: Partial<Change>): Change => ({
    ...{ kind: 'amount-changed', pattern: 'drip-pricing', label: 'Fee', breaks: true },
    ...over,
  });
  test.each([
    [change({ before: 900, after: 1900, unit: 'paise' }), 'Fee went from ₹9 to ₹19.'],
    [change({ after: 1900, unit: 'paise' }), 'Fee has a different amount.'],
    [change({ kind: 'new-fee', after: 1900, unit: 'paise' }), 'Fee, ₹19, was not there last time.'],
    [change({ kind: 'new-fee' }), 'Fee was not there last time.'],
    [change({ kind: 'prominence-changed', before: 2, after: 3 }), 'Fee went from 2 to 3.'],
    [change({ kind: 'resolved' }), 'Fee. This was found last time and is gone.'],
  ])('%#', (input, sentence) => expect(sayChange(input)).toBe(sentence));
});
