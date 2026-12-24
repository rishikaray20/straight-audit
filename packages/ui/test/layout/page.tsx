// The views on one page, drawn by name or by seed. `scripts/layout.mjs` drives it.
import {
  type Assessment,
  assess,
  type Dossier,
  type PackData,
  type Paise,
  type VerifyProblem,
  type VerifyResult,
} from '@straight-audit/core';
import { type CopyKey, say } from '@straight-audit/core/copy';
import { render } from 'preact';
import { type Chance, seeded } from '../../../core/test/fixtures/random.ts';
import { Panel, type PanelState } from '../../src/panel/index.ts';
import {
  type JourneyStop,
  journeyStops,
  Library,
  Report,
  type ReportProps,
  type ShelvedJourney,
} from '../../src/report/index.ts';
import { CHANGES, emptyReport, richReport, type Shown } from '../fixtures/journey.ts';
import { NO_ACTIONS, PANEL_STATES, SHELF } from '../fixtures/panel.ts';
import { drawShots } from '../fixtures/shots.ts';
import { stretchedAudit } from '../fixtures/stretched.ts';
import { wildAssessment } from '../fixtures/wild.ts';
import { measureContrast, readLetters } from './contrast.ts';
import { findProblems } from './inspect.ts';
import '../../src/tokens.css';

const host = document.createElement('div');
document.body.style.margin = '0';
document.body.append(host);

const nothing = () => {};

const drawReport = ({ pack, ...shown }: Shown, input: Partial<ReportProps> = {}) =>
  render(
    <Report
      {...shown}
      pack={pack}
      onAnswer={nothing}
      onCheck={async () => ({ ok: true, seal: pack.seal, problems: [] })}
      {...input}
      shots={input.shots ?? drawShots(shown.dossier.purchase?.observations ?? [])}
    />,
    host,
  );

/** What a person does to get to a state that no input leads to. */
const press = (label: CopyKey) =>
  [...host.querySelectorAll('button')].findLast(({ textContent }) => textContent === say(label))?.click();

const drawCompared = () => {
  const shown = richReport();
  drawReport(shown, { compareWith: { pack: shown.pack, changes: CHANGES } });
};
const drawChecked = (problems: readonly VerifyProblem[], seal: string) => {
  const shown = richReport();
  const result: VerifyResult = { ok: problems.length === 0, seal, problems: [...problems] };
  drawReport({ ...shown, pack: { ...shown.pack, seal } }, { onCheck: async () => result });
  press('report.check');
};
const EDITED: readonly VerifyProblem[] = [
  { kind: 'payload-changed', at: 'record 5' },
  { kind: 'findings-differ', at: 'assessment' },
];

const drawPanel = (state: PanelState) => render(<Panel state={state} actions={NO_ACTIONS} />, host);

const drawLibrary = (journeys: readonly ShelvedJourney[]) =>
  render(
    <Library journeys={journeys} bytesUsed={4_600_000} onOpen={nothing} onDelete={nothing} onDeleteAll={nothing} />,
    host,
  );

const VIEWS: Readonly<Record<string, () => void>> = {
  'report-rich': () => drawReport(richReport()),
  'report-empty': () => drawReport(emptyReport()),
  'report-compared': drawCompared,
  'report-unchanged': () => drawChecked([], '7a'.repeat(32)),
  'report-edited': () => drawChecked(EDITED, 'c4'.repeat(32)),
  'report-no-picture': () => drawReport(richReport(), { shots: [] }),
  'report-to-tie': () => drawReport(richReport(), { onTie: nothing, onSaveSteps: nothing }),
  'library-books': () => drawLibrary(SHELF),
  'library-asking': () => {
    drawLibrary(SHELF);
    press('library.delete');
  },
  'library-empty': () => drawLibrary([]),
  ...Object.fromEntries(Object.entries(PANEL_STATES).map(([name, state]) => [`panel-${name}`, () => drawPanel(state)])),
};

const packOf = (seed: number): PackData => ({
  format: 'straight-audit-pack',
  schema: 1,
  records: [],
  shots: [],
  seal: seed.toString(16).padStart(64, '0'),
});

/** Half the seeds show what the detectors say, half what no detector would. */
const assessmentFor = (dossier: Dossier, seed: number): Assessment =>
  seed % 2 === 0 ? assess(dossier) : wildAssessment(dossier, seed);

const seedReport = (seed: number) => {
  const { dossier, shots } = stretchedAudit(seed);
  drawReport({ dossier, assessment: assessmentFor(dossier, seed), pack: packOf(seed) }, { shots });
  for (const details of host.querySelectorAll('details')) details.open = true;
};

const stateFrom = (chance: Chance, site: string, stops: readonly JourneyStop[]): PanelState => {
  const count = chance.whole(0, 60);
  const states: readonly PanelState[] = [
    { at: 'recording', site, count, stops },
    { at: 'stop', stops },
    { at: 'finished', found: count, loose: 13, stops },
    { at: 'nothing', tested: 9, loose: count, stops },
    { at: 'finishing', stops },
    { at: 'ask', site },
    { at: 'frame', site },
  ];
  return chance.pick(states) ?? { at: 'ask', site };
};

const seedPanel = (seed: number) => {
  const { dossier } = stretchedAudit(seed);
  const stops = journeyStops(dossier, assessmentFor(dossier, seed));
  const known = stops.length > 0 ? stops : [{ at: 'o1', stage: 'cart' as const, total: 0 as Paise, marks: [] }];
  drawPanel(stateFrom(seeded(seed), dossier.purchase?.site ?? 'https://shop.example.in', known));
};

const SEEDED: Readonly<Record<string, (seed: number) => void>> = { report: seedReport, panel: seedPanel };

/** One frame for the first drawing, one for what follows from its size. */
const drawn = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const harness = {
  views: Object.keys(VIEWS),
  draw: (name: string) => {
    render(null, host);
    VIEWS[name]?.();
  },
  drawSeed: (view: string, seed: number) => {
    render(null, host);
    SEEDED[view]?.(seed);
  },
  findProblems,
  readLetters,
  measureContrast,
  /** Draws every seed of one view and returns what is wrong with each. */
  inspectSeeds: async (view: string, seeds: readonly number[]) => {
    const problems: { seed: number; found: string[] }[] = [];
    for (const seed of seeds) {
      harness.drawSeed(view, seed);
      await drawn();
      const found = findProblems();
      if (found.length > 0) problems.push({ seed, found });
    }
    return problems;
  },
};
export type Harness = typeof harness;

Object.assign(globalThis, { harness });
