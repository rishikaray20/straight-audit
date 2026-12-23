// The properties that must always hold. P1 to P4 live here; P5 to P8 need a browser and live with their hosts.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  assess,
  buildPack,
  canonical,
  formatRupees,
  journey,
  ledger,
  type PriceRow,
  readLedger,
  verifyPack,
} from '../../src/index.ts';
import { awkwardBill, besideIt, ordinaryBill, wrongBill } from '../fixtures/bills.ts';
import { demoJourney, makeJourney, makeObservation } from '../fixtures/index.ts';
import { sha256 } from '../fixtures/sha256.ts';

describe('P1 conservation', () => {
  const at = (rows: readonly PriceRow[]) => makeJourney([{ ...makeObservation(0, 'payment'), rows: [...rows] }]);
  const page = fc.oneof(
    { weight: 2, arbitrary: ordinaryBill.map(({ rows }) => ({ rows, isOrdinary: true })) },
    { weight: 1, arbitrary: wrongBill.map(({ rows }) => ({ rows, isOrdinary: false })) },
    { weight: 1, arbitrary: awkwardBill.map(({ rows }) => ({ rows, isOrdinary: false })) },
    fc.tuple(ordinaryBill, awkwardBill).map(([bill, other]) => ({ rows: besideIt(bill, other), isOrdinary: true })),
  );

  test('on 10,000 bills, rows plus the remainder equal the total shown, to the paisa', {
    timeout: 60_000,
  }, async () => {
    await fc.assert(
      fc.property(page, ({ rows, isOrdinary }) => {
        const { steps } = ledger.parse(readLedger(at(rows)));
        for (const reading of steps.flatMap(({ readings }) => readings)) {
          const sum = reading.rows.reduce((acc, row) => acc + row.sign * row.amount, 0);
          expect(sum + reading.remainder).toBe(reading.total);
        }
        if (isOrdinary) expect(steps).toMatchObject([{ state: 'balanced', readings: [{ remainder: 0, changes: 0 }] }]);
      }),
      { numRuns: 10_000 },
    );
  });
});

describe('P2 no silent clean', () => {
  test('a journey with any observation taken out has no section marked Straight', async () => {
    const whole = demoJourney();
    await fc.assert(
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
