// The properties that must always hold. P1 to P4 live here; P5 to P8 need a browser and live with their hosts.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { assess, buildPack, canonical, formatRupees, journey, readLedger, verifyPack } from '../../src/index.ts';
import { demoJourney, makeJourney, makeObservation, rupees } from '../fixtures/index.ts';
import { sha256 } from '../fixtures/sha256.ts';

const line = (label: string) =>
  fc.integer({ min: 100, max: 5_000_000 }).map((amount) => ({ label, amount: rupees(amount / 100) }));
const bill = fc
  .tuple(
    fc.array(line('Block print kurta'), { minLength: 1, maxLength: 4 }),
    fc.option(line('Discount'), { nil: undefined }),
    fc.option(line('Delivery'), { nil: undefined }),
    fc.option(line('Platform fee'), { nil: undefined }),
    fc.integer({ min: 0, max: 10_000_000 }),
  )
  .map(([items, discount, delivery, fee, total]) => ({
    rows: [...items, discount, delivery, fee].filter((row) => row !== undefined),
    total: rupees(total / 100),
  }));

describe('P1 conservation', () => {
  test('rows plus the remainder equal the total shown, to the paisa', () => {
    fc.assert(
      fc.property(bill, ({ rows, total }) => {
        const seen = makeObservation(0, 'payment', { rows: [...rows, { label: 'Total', amount: total }] });
        for (const reading of readLedger(makeJourney([seen])).steps.flatMap((step) => step.readings)) {
          const sum = reading.rows.reduce((acc, row) => acc + row.sign * row.amount, 0);
          expect(sum + reading.remainder).toBe(reading.total);
        }
      }),
      { numRuns: 1000 },
    );
  });
});

describe('P2 no silent clean', () => {
  test('a journey with any observation taken out has no section marked Straight', () => {
    const whole = demoJourney();
    fc.assert(
      fc.property(fc.subarray(whole.observations, { maxLength: whole.observations.length - 1 }), (observations) => {
        const { sections } = assess({ purchase: { ...whole, observations }, answers: [] });
        expect(sections.filter(({ verdict }) => verdict === 'straight')).toEqual([]);
      }),
    );
  });
});

describe('P3 grounded', () => {
  test('every finding points at records that exist', () => {
    const purchase = demoJourney();
    const known = new Set(purchase.observations.flatMap(({ id, rows }) => [id, ...rows.map((row) => row.id)]));
    for (const { records, at, measures } of assess({ purchase, answers: [] }).findings) {
      for (const ref of [...records, at, ...measures.flatMap(({ from }) => from)]) expect(known).toContain(ref);
    }
  });
});

describe('P4 deterministic', () => {
  test('the same journey gives the same bytes, and a change to any one of them is caught', async () => {
    const input = { dossier: { purchase: demoJourney(), answers: [] }, shots: [], version: '0.1.0' };
    const text = canonical(await buildPack(input, sha256));
    expect(canonical(await buildPack(structuredClone(input), sha256))).toBe(text);
    expect(await verifyPack(text, sha256)).toMatchObject({ ok: true, problems: [] });
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: text.length - 1 }),
        fc.integer({ min: 32, max: 126 }),
        async (index, code) => {
          const changed = text.slice(0, index) + String.fromCharCode(code) + text.slice(index + 1);
          fc.pre(changed !== text);
          expect((await verifyPack(changed, sha256)).ok).toBe(false);
        },
      ),
      { numRuns: 200 },
    );
  });
});

test('the demo journey tells the story in the design', () => {
  const purchase = journey.parse(demoJourney());
  const { findings, ledger } = assess({ purchase, answers: [] });
  expect([ledger?.first, ledger?.last].map((amount) => amount && formatRupees(amount))).toEqual(['₹1,299', '₹1,427']);
  expect(findings.map(({ words }) => words.label)).toContain('Platform fee');
});

test.todo('P5 private: canary values typed into every field never leave the page (capture)');
test.todo('P6 silent: the extension makes no network requests (extension)');
test.todo('P7 invisible: recording changes nothing on the page (capture)');
test.todo('P8 never pays: the runner refuses every pay control (runner)');
