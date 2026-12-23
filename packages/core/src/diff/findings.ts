import { type Assessment, type Change, type Dossier, type Finding, refIn } from '../contract/index.ts';
import { feeWords } from '../ledger/keys.ts';
import { journeysOf, observationsOf } from './journeys.ts';

export interface Side {
  readonly dossier: Dossier;
  readonly assessment: Assessment;
}

/** Words of a finding that say where or how often, and so may change while it stays the same finding. */
const CIRCUMSTANCE: ReadonlySet<string> = new Set(['step', 'shown', 'missing', 'times', 'days']);

/** The words on the page behind each record, for findings that quote none. */
const wordsByRef = (dossier: Dossier): ReadonlyMap<string, string> =>
  new Map([
    ...observationsOf(dossier).flatMap(({ seen, ref }) => [
      ...[...seen.rows, ...seen.fields].map(({ id, label }) => [ref(id), label] as const),
      ...[...seen.controls, ...seen.timers, ...seen.claims, ...seen.dialogs, ...seen.notices].map(
        ({ id, text }) => [ref(id), text] as const,
      ),
      ...seen.items.map(({ id, title }) => [ref(id), title] as const),
    ]),
    ...journeysOf(dossier).flatMap(({ purpose, timerReadings }) =>
      timerReadings.map(({ id, timer }) => [refIn(purpose, id), timer] as const),
    ),
  ]);

interface Subject {
  readonly finding: Finding;
  readonly label: string;
  /** Pattern and subject. Ids, amounts, steps and strength are left out. */
  readonly key: string;
}

/** Keys are read in alphabetical order, so the order they were written in does not matter. */
const byName = ([left]: readonly [string, string], [right]: readonly [string, string]) => (left < right ? -1 : 1);

const subjectsOf = ({ dossier, assessment }: Side): readonly Subject[] => {
  const known = wordsByRef(dossier);
  return assessment.findings.map((finding) => {
    const quoted = Object.entries(finding.words)
      .filter(([name]) => !CIRCUMSTANCE.has(name))
      .sort(byName)
      .map(([, text]) => text);
    const recorded = finding.records.flatMap((ref) => known.get(ref) ?? []).slice(0, 1);
    const subject = quoted.length > 0 ? quoted : recorded;
    const key = [finding.pattern, ...subject.map((text) => feeWords(text).join(' '))].join('\n');
    return { finding, label: finding.words.label ?? subject[0] ?? '', key };
  });
};

type Shown = Pick<Change, 'before' | 'after' | 'unit'>;

const amountOf = ({ measures }: Finding, side: 'before' | 'after'): Shown => {
  for (const { unit, value } of measures)
    if (unit === 'paise' || unit === 'percent' || unit === 'ms') return { [side]: value, unit };
  return {};
};

const isFound = ({ finding }: Subject) => finding.strength === 'found';

const isNew = (subject: Subject, known: readonly Subject[]): boolean =>
  !known.some((other) => other.key === subject.key && (isFound(other) || !isFound(subject)));

/** Something that is gone is only resolved when the pattern was fully looked at again. */
const isTested = ({ assessment }: Side, { finding }: Subject): boolean =>
  assessment.sections.some(({ pattern, missing }) => pattern === finding.pattern && missing.length === 0);

/** One change for each subject, so two findings about one thing are not counted twice. */
const once = (subjects: readonly Subject[]): readonly Subject[] => [
  ...new Map(subjects.map((subject) => [`${subject.key}\n${subject.finding.strength}`, subject])).values(),
];

/** Findings that were not there before, and findings that are gone. Only a new Found breaks a build. */
export const findingChanges = (before: Side, after: Side): Change[] => {
  const [then, now] = [subjectsOf(before), subjectsOf(after)];
  const added = once(now.filter((subject) => isNew(subject, then))).map(
    (subject): Change => ({
      kind: 'new-finding',
      pattern: subject.finding.pattern,
      label: subject.label,
      breaks: isFound(subject),
      ...amountOf(subject.finding, 'after'),
      afterRef: subject.finding.at,
    }),
  );
  const gone = once(then.filter(({ key }) => !now.some((other) => other.key === key))).filter((subject) =>
    isTested(after, subject),
  );
  return [
    ...added,
    ...gone.map(
      (subject): Change => ({
        kind: 'resolved',
        pattern: subject.finding.pattern,
        label: subject.label,
        breaks: false,
        ...amountOf(subject.finding, 'before'),
        beforeRef: subject.finding.at,
      }),
    ),
  ];
};
