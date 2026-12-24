// What the home page draws, worked out from one journey and its assessment. Every number, sentence and
// file name on the page comes through here, so none of them can be a fixed text.
import type {
  Assessment,
  Component,
  Finding,
  Journey,
  Ledger,
  Observation,
  Paise,
  PriceRow,
  Stage,
  StepLedger,
} from '@straight-audit/core';
import { type CopyKey, culprit, isCopyKey, say, sayFinding, sayOrigin } from '@straight-audit/core/copy';

/** Something that was added to the bill without being asked for, or was not shown before. */
export interface Addition {
  readonly id: string;
  readonly label: string;
  readonly amount: Paise;
  /** One short sentence for its slip, and one that names who did it. */
  readonly says: string;
  readonly by: string;
  /** The file that put it there, or null when nothing can be named. */
  readonly script: string | null;
  /** Which stop of the journey it was first seen at. */
  readonly stop: number;
}
export interface Stop {
  readonly stage: Stage;
  readonly total: Paise;
}
/** Everything one script added. On the page it is one sheet. */
export interface Layer {
  readonly id: string;
  readonly name: string;
  readonly amount: Paise;
  readonly additions: readonly Addition[];
}
export interface Story {
  readonly stops: readonly Stop[];
  readonly additions: readonly Addition[];
  readonly layers: readonly Layer[];
  readonly first: Paise;
  readonly last: Paise;
  /** What the additions come to. */
  readonly added: Paise;
  /** The bill as the last step showed it, without its total. */
  readonly bill: readonly PriceRow[];
}

const NONE = 0 as Paise;
const sum = (amounts: readonly Paise[]) => amounts.reduce((total, amount) => total + amount, 0) as Paise;

const SLIP_WORDS: Readonly<Record<string, CopyKey>> = {
  'finding.drip.fee': 'thread.slip.fee',
  'finding.drip.notice': 'thread.slip.notice',
  'finding.sneak.item': 'thread.slip.item',
  'finding.sneak.ticked': 'thread.slip.ticked',
};

const nameStep = (stage: Stage) => {
  const key = `stage.the.${stage}`;
  if (stage === 'payment') return say('stage.last');
  return say(isCopyKey(key) ? key : 'stage.the.other');
};

const amountIn = ({ measures }: Finding) =>
  measures.find(({ name, unit }) => name === 'amount' && unit === 'paise')?.value;

const rowsOf = ({ observations }: Journey) =>
  new Map(observations.flatMap(({ rows }) => rows.map((row) => [row.id, row])));

interface Sources {
  readonly rows: ReadonlyMap<string, PriceRow>;
  readonly stops: readonly Observation[];
}

/** A finding has the better sentence, so it is asked first. */
const fromFinding = (finding: Finding, { rows, stops }: Sources): Addition[] => {
  const amount = amountIn(finding);
  const key = SLIP_WORDS[finding.say];
  const stop = stops.findIndex(({ id }) => id === finding.at);
  if (amount === undefined || !key || stop < 0) return [];
  const row = finding.records.flatMap((id) => rows.get(id) ?? [])[0];
  const label = finding.words.label ?? row?.label ?? '';
  const step = nameStep(stops[stop]?.stage ?? 'other');
  return [
    {
      id: row?.id ?? finding.id,
      label,
      amount: amount as Paise,
      says: label ? say(key, { label, step }) : sayFinding(finding),
      by: sayOrigin(finding.origin),
      script: culprit(finding.origin),
      stop,
    },
  ];
};

/** Money that goes the other way, or was already counted, never pulls the thread up. */
const PULLS_UP: ReadonlySet<Component['role']> = new Set(['item', 'fee', 'delivery', 'tax-added', 'tip']);

const wordsFor = ({ role, shownBefore }: Component): CopyKey => {
  if (shownBefore === 'notice') return 'thread.slip.notice';
  return role === 'item' || role === 'tip' ? 'thread.slip.item' : 'thread.slip.fee';
};

/** The ledger follows every charge from the step it came in at, before any finding can be certain. */
const fromLedger = (component: Component, { stops }: Sources): Addition[] => {
  const { label, role, amount, origin, chosen, advertised, shownBefore, firstRow, firstStep } = component;
  const stop = stops.findIndex(({ id }) => id === firstStep);
  const isExpected = chosen || advertised || shownBefore === 'amount';
  if (isExpected || !PULLS_UP.has(role) || amount <= 0 || stop < 0) return [];
  const says = say(wordsFor(component), { label, step: nameStep(stops[stop]?.stage ?? 'other') });
  return [{ id: firstRow, label, amount, says, by: sayOrigin(origin), script: culprit(origin), stop }];
};

/** Two findings may speak about one row. The first one tells the story. */
const onePerThing = (additions: readonly Addition[]) =>
  additions.filter(
    ({ label, amount }, index) =>
      additions.findIndex((other) => other.label === label && other.amount === amount) === index,
  );

const inOrder = (additions: readonly Addition[]) => additions.toSorted((left, right) => left.stop - right.stop);

/** From the page up: what was added last lies lowest. Its row is the lowest on the page as well, so each
 *  sheet has to rise only a little to show the one under it. */
const layersOf = (additions: readonly Addition[]): Layer[] => {
  const names = [...new Set(additions.map(({ script }) => script))].reverse();
  return names.map((script, index) => {
    const own = additions.filter((addition) => addition.script === script);
    const amount = sum(own.map((addition) => addition.amount));
    return { id: `layer-${index + 1}`, name: script ?? say('apart.noScript'), amount, additions: own };
  });
};

const totalIn = (steps: readonly StepLedger[], id: string) =>
  steps.find(({ observation }) => observation === id)?.readings[0]?.total;

/** A step that shows no total cost what the step before it did. */
const stopsOf = (observations: readonly Observation[], ledger: Ledger | null): Stop[] => {
  let known = ledger?.first ?? NONE;
  return observations.map(({ id, stage }) => {
    known = totalIn(ledger?.steps ?? [], id) ?? known;
    return { stage, total: known };
  });
};

const billOf = (observation: Observation | undefined, ledger: Ledger | null): PriceRow[] => {
  const step = ledger?.steps.find(({ observation: id }) => id === observation?.id);
  const summed = new Set(step?.readings[0]?.rows.filter(({ sign }) => sign !== 0).map(({ row }) => row));
  return observation?.rows.filter(({ id }) => summed.has(id)) ?? [];
};

export const tellStory = (journey: Journey, { findings, ledger }: Assessment): Story => {
  const sources = { rows: rowsOf(journey), stops: journey.observations };
  const found = findings.flatMap((finding) => fromFinding(finding, sources));
  const followed = (ledger?.components ?? []).flatMap((component) => fromLedger(component, sources));
  const additions = inOrder(onePerThing([...found, ...followed]));
  const stops = stopsOf(journey.observations, ledger);
  return {
    stops,
    additions,
    layers: layersOf(additions),
    first: ledger?.first ?? NONE,
    last: stops.at(-1)?.total ?? NONE,
    added: sum(additions.map(({ amount }) => amount)),
    bill: billOf(journey.observations.at(-1), ledger),
  };
};

export const sayNumber = (count: number): string => {
  const key = `number.${count}`;
  return isCopyKey(key) ? say(key) : String(count);
};

/** The line under the straight thread: how much, and how many scripts. */
export const sayWhatHappened = (
  { added, additions }: Pick<Story, 'added' | 'additions'>,
  show: (amount: Paise) => string,
) => {
  if (additions.length === 0) return say('thread.nothing');
  const scripts = new Set(additions.flatMap(({ script }) => script ?? [])).size;
  const sentence = say('thread.added', { amount: show(added) });
  if (scripts === 0) return sentence;
  const who = scripts === 1 ? say('thread.added.one') : say('thread.added.many', { count: sayNumber(scripts) });
  return `${sentence} ${who}`;
};

export const isFrom = (row: PriceRow, layer: Layer) =>
  layer.additions.some(({ label, amount }) => label === row.label && amount === row.amount);
