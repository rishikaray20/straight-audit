import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { canonical, type PriceRow, readLedger, readStep, type StepLedger } from '../../src/index.ts';
import { awkwardBill, type Bill, besideIt, ordinaryBill, wrongBill } from '../fixtures/bills.ts';
import { makeJourney, makeObservation, rupees } from '../fixtures/index.ts';

const seen = (rows: readonly PriceRow[], seq = 0) => ({
  ...makeObservation(seq, 'payment'),
  rows: rows.map((row) => ({ ...row, id: row.id.replace(/^o\d+/, `o${seq + 1}`) })),
});
const read = (rows: readonly PriceRow[]): StepLedger => readStep(seen(rows));
const paidIn = ({ readings }: StepLedger) =>
  (readings[0]?.rows ?? [])
    .filter(({ sign, amount }) => sign !== 0 && amount !== 0)
    .map(({ row, sign, amount }) => `${row} ${sign * amount}`)
    .sort();

const anyBill: fc.Arbitrary<Bill> = fc.oneof(ordinaryBill, wrongBill, awkwardBill);
const anyPage = fc.oneof(
  anyBill.map(({ rows }) => rows),
  fc.tuple(anyBill, anyBill).map(([bill, other]) => besideIt(bill, other)),
);
const SEED = 20_231_130;
/** Coverage on a busy machine takes several times as long as a plain run. */
const SLOW = { timeout: 60_000 };

describe('the same page in any order', () => {
  test('gives the same ledger, byte for byte', SLOW, async () => {
    const shuffled = anyPage.chain((rows) =>
      fc.tuple(fc.constant(rows), fc.shuffledSubarray([...rows], { minLength: rows.length, maxLength: rows.length })),
    );
    await fc.assert(
      fc.property(shuffled, ([rows, mixed]) => {
        const ledger = canonical(readLedger(makeJourney([seen(rows)])));
        expect(canonical(readLedger(makeJourney([seen(mixed)])))).toBe(ledger);
        expect(canonical(readLedger(structuredClone(makeJourney([seen(rows)]))))).toBe(ledger);
      }),
      { numRuns: 1000 },
    );
  });
  test('and rows drawn in the very same place fall back on their ids', () => {
    const row = (id: string, label: string, amount: number): PriceRow =>
      ({
        ...(seen([]).rows[0] ?? {}),
        ...makeObservation(0, 'payment', { rows: [{ label, amount: rupees(amount) }] }).rows[0],
        id,
      }) as PriceRow;
    const rows = [
      row('o1.r2', 'Kurta', 1299),
      row('o1.r10', 'Total', 1348),
      row('o1.r3', 'Total', 1299),
      row('o1.r4', 'Delivery', 49),
    ];
    expect(read(rows.toReversed())).toEqual(read(rows));
    expect(read(rows).readings[0]?.total).toBe(134_800);
  });
});

describe('two bills on a page', () => {
  test('are never mixed: the one in the summary is read as if it were alone', SLOW, async () => {
    await fc.assert(
      fc.property(anyBill, anyBill, (bill, other) => {
        expect(read(besideIt(bill, other))).toEqual(read(bill.rows));
      }),
      { numRuns: 1000 },
    );
  });
});

describe('what is followed through a journey', () => {
  test('the parts still paid for at the last step add up to its total, less what is unexplained', SLOW, async () => {
    await fc.assert(
      fc.property(anyBill, anyBill, (first, second) => {
        const { steps, components } = readLedger(makeJourney([seen(first.rows), seen(second.rows, 1)]));
        const [reading] = steps[1]?.readings ?? [];
        if (!reading) return;
        const last = components.filter(({ lastStep }) => lastStep === 'o2');
        const sum = last.reduce((acc, { role, amount }) => acc + (role === 'discount' ? -amount : amount), 0);
        const stands = reading.rows.some(
          ({ role, sign }) => sign === 1 && (role === 'subtotal' || role === 'list-price'),
        );
        if (!stands) expect(sum + reading.remainder).toBe(reading.total);
      }),
      { numRuns: 1000 },
    );
  });
});

/** Measured on a fixed seed, so the numbers in the assertions are the ones a run gives. */
describe('how often a bill is read right', () => {
  const RUNS = 4000;
  const rate = (hits: readonly boolean[]) => hits.filter(Boolean).length / hits.length;

  test('awkward labels, with a total that is right', SLOW, async ({ annotate }) => {
    const bills = await fc.sample(awkwardBill, { numRuns: RUNS, seed: SEED });
    const steps = bills.map((bill) => ({ bill, step: read(bill.rows) }));
    const balanced = rate(steps.map(({ step }) => step.state === 'balanced'));
    const right = rate(steps.map(({ bill, step }) => paidIn(step).join() === [...bill.paid].sort().join()));
    const doubted = rate(steps.map(({ step }) => step.state === 'two-readings'));
    await annotate(`awkward: balanced ${balanced}, right rows ${right}, two readings ${doubted}`);
    expect(balanced).toBeGreaterThan(0.98);
    expect(right).toBeGreaterThan(0.98);
    expect(doubted).toBeLessThan(0.015);
  });

  test('ordinary labels, with a total that hides a charge', SLOW, async ({ annotate }) => {
    const bills = await fc.sample(wrongBill, { numRuns: RUNS, seed: SEED });
    const steps = bills.map((bill) => ({ bill, step: read(bill.rows) }));
    const shown = rate(steps.map(({ step }) => step.state === 'remainder'));
    const exact = rate(steps.map(({ bill, step }) => step.readings[0]?.remainder === bill.shown - bill.right));
    await annotate(`hidden charge: shown ${shown}, to the paisa ${exact}`);
    expect(shown).toBeGreaterThan(0.98);
    expect(exact).toBeGreaterThan(0.95);
  });
});
