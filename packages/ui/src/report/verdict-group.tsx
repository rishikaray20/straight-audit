import type { Assessment, Dossier, Finding, Section, Shot, Verdict } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { Mark } from '../parts/mark.tsx';
import { FindingView } from './finding-view.tsx';
import { patternName } from './journey-thread.ts';
import { type OnAnswer, Question } from './question.tsx';
import { UNSEEN } from './unseen.ts';
import './verdict-group.css';

export interface GroupContext {
  readonly dossier: Dossier;
  readonly assessment: Assessment;
  readonly shots: readonly Shot[];
  readonly chosen: string | null;
  readonly anchorOf: (id: string) => string;
  readonly onAnswer: OnAnswer | undefined;
}

/** What was not seen, each with the one thing that would settle it. */
const Missing = ({ section }: { readonly section: Section }) =>
  section.missing.length === 0 ? null : (
    <ul class="missing">
      {section.missing.map((requirement) => (
        <li key={requirement}>{say(`missing.${requirement}`)}</li>
      ))}
    </ul>
  );

interface SectionProps {
  readonly section: Section;
  readonly context: GroupContext;
}

const findingsOf = ({ findings }: Section, assessment: Assessment): Finding[] =>
  assessment.findings.filter(({ id }) => findings.includes(id));

/** A pattern with something in it: its name in the first column, its findings beside it. */
const Entry = ({ section, context }: SectionProps) => (
  <section class="entry">
    <div class="entry-head">
      <h3>{patternName(section.pattern)}</h3>
      <Question section={section} onAnswer={context.onAnswer} />
      <Missing section={section} />
    </div>
    <div class="entry-findings">
      {findingsOf(section, context.assessment).map((finding) => (
        <FindingView
          key={finding.id}
          dossier={context.dossier}
          finding={finding}
          shots={context.shots}
          anchor={context.anchorOf(finding.id)}
          chosen={context.chosen === finding.id}
        />
      ))}
    </div>
  </section>
);

/** A pattern with nothing in it: its mark, its name, and what would tie it if it is loose. */
const Line = ({ section, context }: SectionProps) => (
  <li class="line">
    <Mark verdict={section.verdict} />
    <h3>{patternName(section.pattern)}</h3>
    <Missing section={section} />
    <Question section={section} onAnswer={context.onAnswer} />
  </li>
);

const HEADS: Readonly<Record<Verdict, Parameters<typeof say>[0]>> = {
  found: 'verdict.found',
  'needs-eyes': 'verdict.needs-eyes',
  straight: 'verdict.straight',
  'loose-end': 'verdict.loose-ends',
};

interface VerdictGroupProps {
  readonly verdict: Verdict;
  readonly context: GroupContext;
}

/** All patterns that came out the same way. Left out when there are none. */
export const VerdictGroup = ({ verdict, context }: VerdictGroupProps) => {
  const sections = context.assessment.sections.filter((section) => section.verdict === verdict);
  if (sections.length === 0) return null;
  const withFindings = verdict === 'found' || verdict === 'needs-eyes';
  return (
    <section class="group" data-verdict={verdict}>
      <header class="group-head">
        <h2>
          {say(HEADS[verdict])}{' '}
          <span class="group-count">
            {say('verdict.count', { count: sections.length, total: context.assessment.sections.length })}
          </span>
        </h2>
        <p>{say(`verdict.${verdict}.means`)}</p>
        {verdict === 'straight' && <p>{say('verdict.straight.unseen', UNSEEN)}</p>}
      </header>
      {withFindings ? (
        sections.map((section) => <Entry key={section.pattern} section={section} context={context} />)
      ) : (
        <ul class="lines">
          {sections.map((section) => (
            <Line key={section.pattern} section={section} context={context} />
          ))}
        </ul>
      )}
    </section>
  );
};
