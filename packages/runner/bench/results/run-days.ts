// A sale that ended yesterday and is on again today can only be seen by coming back. This replays a case on three
// days in a row in one shop, each day with the packs of the days before, as a merchant's own build would.
import { assess, type Journey, type Verdict } from '@straight-audit/core';
import { type LabCase, startLab } from '@straight-audit/lab';
import type { Run } from '../../src/audit/audit.ts';
import type { Clock } from '../../src/timers/clock.ts';
import { labMeans, playInLab } from '../lab/play-case.ts';
import type { Tools } from './run-case.ts';

const DAY = 24 * 60 * 60 * 1000;
/** A sale that ended on two earlier days and is on again is Found, so the third day is the first that can tell. */
const DAYS = 3;

export interface DaysResult {
  readonly id: string;
  readonly kind: LabCase['kind'];
  readonly expected: Verdict;
  /** The verdict on each day, with the days before it as history. */
  readonly verdicts: readonly Verdict[];
}

/** A clock on which whole days can pass between two runs. */
const daily = (clock: Clock) => {
  let ahead = 0;
  const now = () => clock.now() + ahead;
  return {
    clock: {
      ...clock,
      now,
      dress: async (context, shiftMs) => {
        await context.clock.install({ time: now() + shiftMs });
      },
    } satisfies Clock,
    nextDay: () => {
      ahead += DAY;
    },
  };
};

export const runDays = async (
  { browser, kit }: Tools,
  { id, kind, pattern, expect, journeys }: LabCase,
): Promise<DaysResult> => {
  const means = labMeans({ browser, kit });
  const { clock, nextDay } = daily(means.clock);
  const run: Run = { ...means, clock };
  const lab = await startLab(0, { now: clock.now });
  const history: Journey[][] = [];
  const verdicts: Verdict[] = [];
  try {
    for (let day = 0; day < DAYS; day += 1) {
      const { dossier } = await playInLab(run, lab, journeys, history);
      verdicts.push(assess(dossier).sections.find((section) => section.pattern === pattern)?.verdict ?? 'loose-end');
      history.push([dossier.purchase, dossier.subscribe, dossier.cancel].filter((journey) => journey !== undefined));
      nextDay();
    }
    return { id, kind, expected: expect.verdict, verdicts };
  } finally {
    await lab.close();
  }
};
