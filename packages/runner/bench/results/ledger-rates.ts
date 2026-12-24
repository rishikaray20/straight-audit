// How often a generated bill is read right. The bills come from a fixed seed, so a run gives the same numbers.
import { readStep, type StepLedger } from '@straight-audit/core';
import { makeObservation } from '@straight-audit/core/fixtures';
import * as fc from 'fast-check';
import { awkwardBill, type Bill, ordinaryBill, wrongBill } from '../../../core/test/fixtures/bills.ts';

export const LEDGER_SEED = 20_231_130;

export interface LedgerRates {
  readonly seed: number;
  readonly bills: number;
  readonly ordinary: { readonly balanced: number };
  readonly awkward: { readonly balanced: number; readonly right: number; readonly twoReadings: number };
  readonly hidden: { readonly shown: number; readonly exact: number; readonly missed: number };
}

const read = ({ rows }: Bill): StepLedger => readStep({ ...makeObservation(0, 'payment'), rows: [...rows] });

/** What the reader says is paid, in the form the generator writes down what was paid. */
const paidIn = ({ readings }: StepLedger): string =>
  (readings[0]?.rows ?? [])
    .filter(({ sign, amount }) => sign !== 0 && amount !== 0)
    .map(({ row, sign, amount }) => `${row} ${sign * amount}`)
    .sort()
    .join();

const sample = async (bills: fc.Arbitrary<Bill>, size: number) =>
  (await fc.sample(bills, { numRuns: size, seed: LEDGER_SEED })).map((bill) => ({ bill, step: read(bill) }));
type Sample = Awaited<ReturnType<typeof sample>>;
const count = (steps: Sample, test: (one: Sample[number]) => boolean) => steps.filter(test).length;

export const measureLedger = async (size: number): Promise<LedgerRates> => {
  const [ordinary, awkward, wrong] = [
    await sample(ordinaryBill, size),
    await sample(awkwardBill, size),
    await sample(wrongBill, size),
  ];
  return {
    ...{ seed: LEDGER_SEED, bills: size },
    ordinary: { balanced: count(ordinary, ({ step }) => step.state === 'balanced') },
    awkward: {
      balanced: count(awkward, ({ step }) => step.state === 'balanced'),
      right: count(awkward, ({ bill, step }) => paidIn(step) === [...bill.paid].sort().join()),
      twoReadings: count(awkward, ({ step }) => step.state === 'two-readings'),
    },
    hidden: {
      shown: count(wrong, ({ step }) => step.state === 'remainder'),
      exact: count(wrong, ({ bill, step }) => step.readings[0]?.remainder === bill.shown - bill.right),
      missed: count(wrong, ({ step }) => step.state !== 'remainder'),
    },
  };
};
