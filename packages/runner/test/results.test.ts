// The results page is only worth reading when it counts right. These cases are made up, so the counts are known.
import { describe, expect, test } from 'vitest';
import { FIRST_RUN } from '../bench/results/first-run.ts';
import { measureLedger } from '../bench/results/ledger-rates.ts';
import type { Results } from '../bench/results/run-all.ts';
import { type CaseResult, inTurns, type Reported } from '../bench/results/run-case.ts';
import {
  alsoInPlanted,
  foundInHonest,
  mismatches,
  precisionOf,
  recallOf,
  scoreAll,
  scoreRoutes,
} from '../bench/results/score.ts';
import { spreadOf } from '../bench/results/timing.ts';
import { writeUp } from '../bench/results/write-up.ts';

const finding = (over: Partial<Reported> = {}): Reported => ({
  ...{ pattern: 'drip-pricing', strength: 'found', says: '₹29 Fee | <b>', amounts: [2900], by: 'fees.js' },
  ...over,
});
const result = (id: string, over: Partial<CaseResult> = {}): CaseResult => ({
  ...{ id, pattern: 'drip-pricing', kind: 'planted', style: 'pages', injection: 'append', also: [], verdict: 'found' },
  ...{ missing: [], findings: [finding()], byHook: [finding()], stops: [], payPressed: 0, steps: 13, ms: 100 },
  expected: { verdict: 'found', amount: 2900, script: 'fees.js' },
  ...over,
});
const honest = (id: string, over: Partial<CaseResult> = {}): CaseResult =>
  result(id, {
    kind: 'honest',
    verdict: 'straight',
    expected: { verdict: 'straight' },
    findings: [],
    byHook: [],
    ...over,
  });

const CASES: readonly CaseResult[] = [
  result('p/hit'),
  result('p/other-script', { byHook: [finding({ by: 'vdom.js' })], injection: 'vdom' }),
  result('p/asked', { verdict: 'needs-eyes', findings: [finding({ strength: 'needs-eyes', amounts: [100] })] }),
  result('p/missed', { verdict: 'straight', findings: [] }),
  honest('h/clean'),
  honest('h/found', { verdict: 'found', findings: [finding()] }),
  honest('h/loose', {
    verdict: 'loose-end',
    missing: ['totals-read'],
    stops: [{ step: 4, reason: 'not-found', what: '' }],
  }),
  honest('h/other', { findings: [finding({ pattern: 'nagging' })] }),
];

describe('counts', () => {
  const drip = scoreAll(CASES).find(({ pattern }) => pattern === 'drip-pricing');

  test('every case is counted once, as it came out', () => {
    expect(drip).toEqual({
      ...{
        pattern: 'drip-pricing',
        planted: 4,
        hits: 2,
        onlyAsked: 1,
        calledStraight: 1,
        honest: 4,
        wronglyFound: 1,
        wronglyAsked: 0,
      },
      ...{ honestLoose: 1, amounts: { expected: 4, right: 2 } },
    });
  });
  test('a planted case called Straight comes before every other mismatch', () => {
    expect(mismatches(CASES).map(({ id }) => id)).toEqual(['p/missed', 'p/asked', 'h/found', 'h/loose']);
  });
  test('recall is out of what was planted, precision out of what was flagged', () => {
    expect(drip && recallOf(drip)).toEqual({ of: 4, right: 2 });
    expect(drip && precisionOf(drip)).toEqual({ of: 3, right: 2 });
  });
  test('each route is counted by how the element was added, and only where there is something to trace', () => {
    const routes = new Map(scoreRoutes(CASES).map((route) => [route.injection, route]));
    expect(routes.get('vdom')).toMatchObject({ browser: { of: 1, right: 1 }, hook: { of: 1, right: 0 } });
    expect(routes.get('append')?.browser).toEqual({ of: 2, right: 2 });
    expect(routes.get('page')?.browser).toEqual({ of: 0, right: 0 });
  });
  test('findings in honest shops are listed whatever their pattern', () => {
    expect(foundInHonest(CASES).map(({ id }) => id)).toEqual(['h/found', 'h/other']);
  });
  test('a second pattern the shop lists itself is not counted as strange', () => {
    const withMore = (also: CaseResult['also']) =>
      result('p/two', { also, findings: [finding(), finding({ pattern: 'nagging' })] });
    expect(alsoInPlanted([withMore(['nagging'])])).toEqual([]);
    expect(alsoInPlanted([withMore([])]).map(({ id }) => id)).toEqual(['p/two']);
  });
});

test('the page shows counts beside percentages, names every mismatch and keeps page text out of the markup', async () => {
  const compared = { floor: spreadOf([1, 2, 3]), work: spreadOf([4, 6, 9]), ratio: 3 };
  const results: Results = {
    ...{ schema: 1, firstRun: FIRST_RUN, date: '2026-12-24', seconds: 90, atOnce: 2, cases: CASES, days: [] },
    ...{ heldOut: null, heldOutNow: [] },
    machine: { system: 'linux x64', processor: 'A processor', cores: 2, host: 'a shared development machine' },
    ledger: await measureLedger(50),
    pack: { observations: 60, bytes: 1000, runs: 25, analysis: compared, check: compared },
  };
  const page = writeUp(results);
  expect(page).toContain(
    '| drip-pricing | 4 | 50.0% (2 of 4) | 1 | 1 | 4 | 1 | 0 | 1 | 66.7% (2 of 3) | 50.0% (2 of 4) | not measured yet |',
  );
  expect(page).toContain(
    '| h/loose | pages | append | straight | loose-end; missing: totals-read; stopped at step 4: not-found |',
  );
  expect(page).toContain('| p/other-script | vdom | fees.js | fees.js | vdom.js |');
  expect(page).toContain('| p/missed | pages | append | found | nothing |');
  expect(page).toContain('₹29 Fee \\| \\<b\\>');
  expect(page).toContain('| Checking a pack | 2 (1 to 3) | 6 (4 to 9) | 3 times |');
  expect(page).toContain('**First run, 2026-12-24:** the exact verdict came out in 131 of 184 cases');
  expect(page).toContain('pressed 0 times in 8 cases');
  expect(page).not.toMatch(/NaN|undefined|\u2014/);

  const { machine } = results;
  const again = writeUp({
    ...results,
    heldOut: { schema: 1, date: '2026-12-25', machine, cases: [result('held/missed', { verdict: 'straight' })] },
    heldOutNow: [result('held/missed')],
  });
  expect(again).toContain('66.7% (2 of 3) | 50.0% (2 of 4) | 0.0% (0 of 1) |');
  expect(again).toContain('Measured once, on 2026-12-25');
  expect(again).toContain('The exact verdict came out in 0.0% (0 of 1) of them.');
  expect(again).toContain('| held/missed | pages | append | found | straight |');
  expect(again).toContain('The exact verdict comes out in 100.0% (1 of 1). This number is no longer held out');
  expect(again).toContain('pressed 0 times in 9 cases');
  expect(again).not.toMatch(/NaN|undefined|\u2014/);
});

test('generated bills are measured the same way each time', async () => {
  const [first, second] = [await measureLedger(200), await measureLedger(200)];
  expect(second).toEqual(first);
  expect(first.hidden.shown + first.hidden.missed).toBe(200);
});

test('never more work at a time than allowed, and the answers keep their order', async () => {
  let running = 0;
  let most = 0;
  const doubled = await inTurns([5, 1, 4, 2, 3], 2, async (item) => {
    running += 1;
    most = Math.max(most, running);
    for (let turn = 0; turn < item; turn += 1) await Promise.resolve();
    running -= 1;
    return item * 2;
  });
  expect(doubled).toEqual([10, 2, 8, 4, 6]);
  expect(most).toBe(2);
});
