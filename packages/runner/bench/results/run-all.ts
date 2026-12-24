// Everything the results file is made of, measured in one go: the lab cases, the generated bills and the packs.
import { availableParallelism, cpus } from 'node:os';
import type { PatternId } from '@straight-audit/core';
import { CASES, HELD_OUT, type LabCase } from '@straight-audit/lab';
import { chromium } from 'playwright';
import type { Kit } from '../../src/audit/kit.ts';
import { FIRST_RUN } from './first-run.ts';
import { type LedgerRates, measureLedger } from './ledger-rates.ts';
import { measurePackCost, type PackCost } from './pack-cost.ts';
import { type CaseResult, inTurns, runCase } from './run-case.ts';
import { type DaysResult, runDays } from './run-days.ts';

const BILLS = 10_000;
const TIMED_RUNS = 25;
const URGENCY: PatternId = 'false-urgency';

export interface Machine {
  readonly system: string;
  readonly processor: string;
  readonly cores: number;
  /** Where it ran, when that is a build service. */
  readonly host: string;
}
/** The one measurement of the held-out cases by rules that had never met them. It is kept as it came out. */
export interface HeldOut {
  readonly schema: 1;
  readonly date: string;
  readonly machine: Machine;
  readonly cases: readonly CaseResult[];
}
export interface Results {
  readonly schema: 1;
  readonly firstRun: typeof FIRST_RUN;
  readonly date: string;
  readonly machine: Machine;
  readonly seconds: number;
  readonly atOnce: number;
  readonly cases: readonly CaseResult[];
  readonly heldOut: HeldOut | null;
  /** The held-out cases with the rules of today. Once the rules have changed, these are no longer held out. */
  readonly heldOutNow: readonly CaseResult[];
  /** The same false urgency cases, replayed on three days in a row with the earlier packs as history. */
  readonly days: readonly DaysResult[];
  readonly ledger: LedgerRates;
  readonly pack: PackCost;
}

const machineOf = (): Machine => ({
  system: `${process.platform} ${process.arch}`,
  processor: cpus()[0]?.model.trim() ?? 'unknown',
  cores: availableParallelism(),
  host: process.env.GITHUB_ACTIONS === 'true' ? 'GitHub Actions' : 'a shared development machine',
});

export interface Wanted {
  readonly kit: Kit;
  /** Only the cases whose id holds this text. */
  readonly only: string;
  readonly atOnce: number;
}
const today = () => new Date().toISOString().slice(0, 10);

export const measureHeldOut = async ({ kit, atOnce }: Omit<Wanted, 'only'>): Promise<HeldOut> => {
  const browser = await chromium.launch();
  try {
    const cases = await inTurns(HELD_OUT, atOnce, (one) => runCase({ browser, kit }, one));
    return { schema: 1, date: today(), machine: machineOf(), cases };
  } finally {
    await browser.close();
  }
};

export const runAll = async ({ kit, only, atOnce }: Wanted, heldOut: HeldOut | null): Promise<Results> => {
  const start = performance.now();
  const chosen = CASES.filter(({ id }) => id.includes(only));
  const browser = await chromium.launch();
  const tools = { browser, kit };
  try {
    const run = (some: readonly LabCase[]) => inTurns(some, atOnce, (one) => runCase(tools, one));
    const cases = await run(chosen);
    // Before the one measurement nobody may see how these come out.
    const heldOutNow = heldOut ? await run(HELD_OUT.filter(({ id }) => id.includes(only))) : [];
    const timed = chosen.filter(({ pattern }) => pattern === URGENCY);
    const days = await inTurns(timed, atOnce, (one) => runDays(tools, one));
    return {
      ...{
        schema: 1,
        firstRun: FIRST_RUN,
        date: today(),
        machine: machineOf(),
        atOnce,
        cases,
        heldOut,
        heldOutNow,
        days,
      },
      ledger: await measureLedger(BILLS),
      pack: await measurePackCost(TIMED_RUNS),
      seconds: Math.round((performance.now() - start) / 1000),
    };
  } finally {
    await browser.close();
  }
};
