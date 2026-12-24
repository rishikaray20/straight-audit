// Turns the measurements into the page people read. Every percentage stands beside its counts.
import type { Results } from './run-all.ts';
import type { CaseResult, Reported } from './run-case.ts';
import type { DaysResult } from './run-days.ts';
import {
  alsoInPlanted,
  type Extra,
  foundInHonest,
  isSilentMiss,
  mismatches,
  type PatternScore,
  precisionOf,
  recallOf,
  type Share,
  scoreAll,
  scoreRoutes,
  tracesIn,
} from './score.ts';
import type { Compared, Spread } from './timing.ts';

const NOT_YET = 'not measured yet';
const percent = ({ right, of }: Share) =>
  of === 0 ? 'no cases' : `${((100 * right) / of).toFixed(1)}% (${right} of ${of})`;
const perBill = (right: number, of: number) => `${((100 * right) / of).toFixed(2)}% (${right} of ${of})`;

const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]): string =>
  [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');

/** Words from a page can hold signs that would break the table or start a link. */
const quoted = (text: string) => text.replace(/[\\`*_[\]<>|]/g, '\\$&');

const patternName = (pattern: string) => (pattern === 'all' ? '**All 11**' : pattern);

const patternRow = (score: PatternScore): (string | number)[] => [
  patternName(score.pattern),
  score.planted,
  percent(recallOf(score)),
  score.onlyAsked,
  score.calledStraight,
  score.honest,
  score.wronglyFound,
  score.wronglyAsked,
  score.honestLoose,
  percent(precisionOf(score)),
  score.amounts.expected === 0 ? 'none expected' : percent({ of: score.amounts.expected, right: score.amounts.right }),
];

/** What came out for the held-out cases of each pattern, for the last column of the table. */
const heldRecall = ({ heldOut }: Results) => {
  const scores = new Map(scoreAll(heldOut?.cases ?? []).map((score) => [score.pattern, score]));
  return ({ pattern }: PatternScore): string => {
    const own = scores.get(pattern);
    return heldOut && own ? percent(recallOf(own)) : NOT_YET;
  };
};

const PATTERN_HEAD = [
  ...[
    'Pattern',
    'Planted',
    'Recall',
    'Only asked about',
    'Called Straight',
    'Honest',
    'Wrongly Found',
    'Wrongly asked about',
  ],
  ...['Honest, left loose', 'Precision', 'Amount right to the paisa'],
];

const listFindings = (findings: readonly Reported[]) =>
  findings
    .map(({ pattern, strength, says, by }) => `${pattern}, ${strength}: ${quoted(says)} (${quoted(by)})`)
    .join('<br>');
const extraTable = (extras: readonly Extra[]) =>
  extras.length === 0
    ? 'None.'
    : table(
        ['Case', 'What was reported'],
        extras.map(({ id, findings }) => [id, listFindings(findings)]),
      );

const cameOut = ({ verdict, missing, stops }: CaseResult) =>
  [
    verdict,
    ...(missing.length > 0 ? [`missing: ${missing.join(', ')}`] : []),
    ...stops.map(({ step, reason, what }) => `stopped at step ${step}: ${reason}${what && ` ${quoted(what)}`}`),
  ].join('; ');

const caseTable = (cases: readonly CaseResult[]) =>
  cases.length === 0
    ? 'None.'
    : table(
        ['Case', 'Shop', 'Added by', 'Expected', 'Came out'],
        cases.map((result) => [result.id, result.style, result.injection, result.expected.verdict, cameOut(result)]),
      );

/** What was missed under its own pattern may still have been shown to the merchant under another. */
const silentTable = (cases: readonly CaseResult[]) =>
  cases.length === 0
    ? 'None.'
    : table(
        ['Case', 'Shop', 'Added by', 'Expected', 'Reported under another pattern'],
        cases.map(({ id, style, injection, expected, findings }) => [
          ...[id, style, injection, expected.verdict],
          findings.length === 0 ? 'nothing' : listFindings(findings),
        ]),
      );

const daysTable = (days: readonly DaysResult[]) =>
  table(
    ['Case', 'Expected', 'Day 1', 'Day 2', 'Day 3'],
    days.map(({ id, expected, verdicts }) => [id, expected, ...verdicts]),
  );

const spread = ({ median, min, max }: Spread) => `${median} (${min} to ${max})`;
const costRow = (name: string, { floor, work, ratio }: Compared) => [
  name,
  spread(floor),
  spread(work),
  `${ratio} times`,
];

const about = ({ date, machine, seconds, atOnce, cases }: Results) => {
  const steps = cases.reduce((sum, one) => sum + one.steps, 0);
  return `Measured on ${date} with \`make results\` on ${machine.host}: ${machine.system}, ${machine.processor}, ${machine.cores} cores. ${cases.length} cases with ${steps} steps, ${atOnce} at a time, took ${seconds} seconds with everything else in this file. This page is written by \`scripts/results.mjs\`; \`docs/results.json\` holds every case.`;
};

const firstRun = ({ firstRun: { date, cases, right, calledStraight, fixedBefore } }: Results) =>
  `**First run, ${date}:** the exact verdict came out in ${right} of ${cases} cases, and ${calledStraight} planted cases were called Straight. ${fixedBefore.length} faults that this same shop had shown were fixed before it: ${fixedBefore.join(', and ')}. The rules were then changed with these results in sight until the shop showed no more mistakes that could be put right. So the numbers below say that the rules fit this shop, and little about any other. The first run and the held-out set are the numbers to judge by.`;

const READ_FIRST = [
  '- The same project wrote the practice shop and the detectors, so real shops will be harder.',
  '- The replay never goes past a phone code. Only this measurement does, and only in the practice shop on this machine, because the one-tap cases could not be measured otherwise.',
  '- Each planted case counts under its own pattern. A planted case can hold a second pattern a fair reader would also see. Such findings are never counted as wrong.',
  '- A case is a hit when its verdict is at least as strong as the shop expects. "Only asked about" counts planted cases that should have been Found and came out as Needs your eyes.',
  '- An honest case is wrongly flagged when more is said than its label expects. A loose end is not a flag, and not an answer.',
  '- Precision is hits out of hits and wrongly flagged honest cases. There are as many honest cases as planted ones here. In a real shop most things are honest, so the share of wrong flags would be larger.',
  '- The held-out set is a second set of cases by an author who had not seen the detectors. It was measured once, after the rules were finished, and that measurement is kept in `docs/held-out.json`.',
  '- One case had its label changed after the first run. `docs/STATUS.md` says which one and why.',
].join('\n');

const routeTable = ({ cases, heldOut }: Results) => {
  const held = new Map(scoreRoutes(heldOut?.cases ?? []).map((route) => [route.injection, route]));
  return table(
    ['How it was added', 'Asking the browser', 'Asking the hook alone', 'Held-out set, asking the browser'],
    scoreRoutes(cases).map(({ injection, browser, hook }) => [
      ...[injection, percent(browser), percent(hook)],
      heldOut ? percent(held.get(injection)?.browser ?? { of: 0, right: 0 }) : NOT_YET,
    ]),
  );
};

const exact = (cases: readonly CaseResult[]) =>
  percent({ of: cases.length, right: cases.length - mismatches(cases).length });

/** The cases the rules had never met, as they came out that one time, and what the rules make of them today. */
const heldOutPart = ({ heldOut, heldOutNow }: Results): string[] => {
  if (!heldOut) return ['Not measured yet.'];
  const { date, cases } = heldOut;
  const wrong = mismatches(cases);
  return [
    `Measured once, on ${date}, before anyone who works on the rules had read these cases. The exact verdict came out in ${exact(cases)} of them.`,
    table(PATTERN_HEAD, scoreAll(cases).map(patternRow)),
    '### Every held-out case that did not match',
    caseTable(wrong),
    '### What was reported in honest held-out shops',
    extraTable(foundInHonest(cases)),
    '### The same cases with the rules of today',
    ...(heldOutNow.length === 0
      ? ['Not played again. No rule has changed since the one measurement.']
      : [
          `The exact verdict comes out in ${exact(heldOutNow)}. This number is no longer held out: rules may have changed after the misses above were read.`,
          caseTable(mismatches(heldOutNow)),
        ]),
  ];
};

/** The name that was given instead, so that a reader can judge if the finding or the name was wrong. */
const wrongNames = ({ cases }: Results) => {
  const wrong = tracesIn(cases).filter(({ wanted, browser, hook }) => browser !== wanted || hook !== wanted);
  if (wrong.length === 0) return 'None.';
  return table(
    ['Case', 'How it was added', 'The shop says', 'Asking the browser', 'Asking the hook alone'],
    wrong.map(({ id, injection, wanted, browser, hook }) => [
      ...[id, injection, quoted(wanted), quoted(browser), quoted(hook) || 'no finding'],
    ]),
  );
};

const ledgerTable = ({ ledger: { bills, ordinary, awkward, hidden } }: Results) =>
  table(
    ['Bills', 'What was measured', 'Rate'],
    [
      ['Ordinary labels, right total', 'The bill adds up', perBill(ordinary.balanced, bills)],
      ['Awkward labels, right total', 'The bill adds up', perBill(awkward.balanced, bills)],
      ['Awkward labels, right total', 'Every row is read for what it is', perBill(awkward.right, bills)],
      ['Awkward labels, right total', 'Two readings fit, and a person is asked', perBill(awkward.twoReadings, bills)],
      ['A charge the page does not show', 'Shown as an unexplained amount', perBill(hidden.shown, bills)],
      ['A charge the page does not show', 'Its amount is right to the paisa', perBill(hidden.exact, bills)],
      ['A charge the page does not show', 'Missed, because another reading fits', perBill(hidden.missed, bills)],
    ],
  );

export const writeUp = (results: Results): string => {
  const { cases, days, pack, heldOutNow } = results;
  const played = [...cases, ...heldOutNow];
  const pressed = played.reduce((sum, one) => sum + one.payPressed, 0);
  const heldOf = heldRecall(results);
  const wrong = mismatches(cases);
  return `${[
    '# Results',
    about(results),
    firstRun(results),
    '## Read this first',
    READ_FIRST,
    '## By pattern',
    `The exact verdict the shop expects came out in ${exact(cases)} of all cases. The last column is the recall in the held-out set.`,
    table(
      [...PATTERN_HEAD, 'Held-out set'],
      scoreAll(cases).map((score) => [...patternRow(score), heldOf(score)]),
    ),
    '## The held-out set',
    ...heldOutPart(results),
    '## Who added it',
    'Planted cases with a finding of their own pattern, and how often the file named is the one that added it. A part that was in the HTML counts as right when it is said to have come with the page. The replay asks the browser and uses the hook where the browser has no answer. The extension only has the hook.',
    routeTable(results),
    'Every case where one of the two gave another name. Only the first finding of the pattern is looked at, so a finding that is itself wrong counts here too.',
    wrongNames(results),
    '## Never pays',
    `The pay buttons of the practice shops were pressed ${pressed} times in ${played.length} cases.`,
    '## Planted, and called Straight',
    'The worst kind of mistake: something was there, and the tool said that nothing was. The last column holds what the same report said under other patterns.',
    silentTable(wrong.filter(isSilentMiss)),
    '## Every other case that did not match',
    caseTable(wrong.filter((result) => !isSilentMiss(result))),
    '## What was reported in honest shops',
    'Every finding in an honest shop that its label does not expect, whatever the pattern.',
    extraTable(foundInHonest(cases)),
    '## Other patterns reported in planted shops',
    'Findings of a pattern that was not planted and that the shop does not list as fairly seen there.',
    extraTable(alsoInPlanted(cases)),
    '## False urgency over three days',
    'The same cases replayed on three days in a row in one shop, each time with the packs of the days before. The clocks of the browser and of the practice shop were moved together.',
    days.length === 0 ? 'No cases.' : daysTable(days),
    '## Reading a bill',
    `${results.ledger.bills} generated bills of each kind, seed ${results.ledger.seed}. The same hand wrote the bills and the reader, so real shops will be harder.`,
    ledgerTable(results),
    '## Time',
    `Median of ${pack.runs} runs in milliseconds, with the shortest and the longest, for a recording of ${pack.observations} steps and ${pack.bytes} bytes. The floor is parsing and hashing the same text. The target is at most 5 times the floor. Timings from a shared machine are provisional: \`make bench\` in GitHub Actions gives the ones to quote.`,
    table(
      ['Work', 'Floor', 'Taken', 'Against the floor'],
      [costRow('From the recording to the findings', pack.analysis), costRow('Checking a pack', pack.check)],
    ),
  ].join('\n\n')}\n`;
};
