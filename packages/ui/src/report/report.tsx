import {
  type Assessment,
  type Dossier,
  formatRupees,
  type PackData,
  type Shot,
  type Verdict,
  type VerifyResult,
} from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { ChangesView, type Comparison } from './changes-view.tsx';
import { FittedAmount } from './fitted-amount.tsx';
import { journeyStops, type PriceStory, priceStory } from './journey-thread.ts';
import { LedgerTables } from './ledger-table.tsx';
import { recall, remember, runCheck } from './memory.ts';
import type { OnAnswer } from './question.tsx';
import { SealView } from './seal-view.tsx';
import { Sheet } from './sheet.tsx';
import { sheetWidth } from './sheet-width.ts';
import { showDay, showSite } from './show.ts';
import { ThreadOnPage } from './thread-on-page.tsx';
import { VerdictGroup } from './verdict-group.tsx';
import { Worksheet } from './worksheet.tsx';
import './report.css';

export interface ReportProps {
  readonly pack: PackData;
  readonly assessment: Assessment;
  readonly dossier: Dossier;
  readonly shots: readonly Shot[];
  readonly onAnswer?: OnAnswer;
  readonly onCheck?: () => Promise<VerifyResult>;
  readonly compareWith?: Comparison;
  /** Saves the pack. When it is here it is the main action, and the check stands beside it. */
  readonly onTie?: () => void;
  readonly onSaveSteps?: () => void;
}

const ORDER: readonly Verdict[] = ['found', 'needs-eyes', 'straight', 'loose-end'];

const journeyIn = ({ purchase, subscribe, cancel }: Dossier) => purchase ?? subscribe ?? cancel;

const sayAdded = ({ first, last, added, scripts }: PriceStory) => {
  if (added === null) return null;
  if (added === 0) return say((last ?? 0) > (first ?? 0) ? 'thread.expected' : 'thread.nothing');
  const by = scripts === 1 ? say('thread.added.one') : say('thread.added.many', { count: scripts });
  const amount = say('thread.added', { amount: formatRupees(added) });
  return scripts === 0 ? amount : `${amount} ${by}`;
};

/** On a laptop the price stands beside the title. On a phone it has the width of the page. */
const priceRoom = (width: number) => (width >= 760 ? { largest: 68, room: 480 } : { largest: 54, room: width - 36 });

const Heading = ({ dossier, story }: { readonly dossier: Dossier; readonly story: PriceStory }) => {
  const journey = journeyIn(dossier);
  const added = sayAdded(story);
  return (
    <header class="report-head">
      <div class="report-words">
        <h1 class="leaf-title">
          {journey ? say('report.title', { site: showSite(journey.site) }) : say('report.title.empty')}
        </h1>
        <p class="report-when">
          {journey ? say('report.when', { day: showDay(journey.startedAt) }) : say('report.empty.line')}
        </p>
        {added && <p class="report-added">{added}</p>}
      </div>
      {story.last !== null && (
        <p class="report-price">
          <span class="report-amount">
            <FittedAmount value={story.last} as="price" {...priceRoom(sheetWidth.value)} />
          </span>
          {say('thread.wouldPay')}
        </p>
      )}
    </header>
  );
};

/** An id of our own for each finding: the one in the file could be anything. */
const anchorsOf = (assessment: Assessment) => {
  const places = new Map(assessment.findings.map(({ id }, index) => [id, `finding-${index + 1}`]));
  return (id: string) => places.get(id) ?? 'finding';
};

const startCheck = (seal: string, onCheck: ReportProps['onCheck']) => onCheck && (() => void runCheck(seal, onCheck));

const startTie = (seal: string, onTie: ReportProps['onTie']) =>
  onTie &&
  (() => {
    onTie();
    remember(seal, { tied: true });
  });

/** Everything in one pack, on one long page. It draws what it is given and works out nothing itself. */
export const Report = (props: ReportProps) => {
  const { pack, assessment, dossier, shots, compareWith, onAnswer } = props;
  const { seal } = pack;
  const { chosen, checked, tied } = recall(seal);
  const anchorOf = anchorsOf(assessment);
  const stops = journeyStops(dossier, assessment);
  const context = { dossier, assessment, shots, chosen, anchorOf, onAnswer };
  const tested = assessment.sections.filter(({ verdict }) => verdict !== 'loose-end').length;
  return (
    <Sheet tested={tested} total={assessment.sections.length}>
      <div class="leaf">
        <Heading dossier={dossier} story={priceStory(assessment)} />
        {stops.length > 0 && (
          <ThreadOnPage
            stops={stops}
            width={sheetWidth.value}
            anchorOf={(id) => `#${anchorOf(id)}`}
            chosen={chosen}
            onChoose={(id) => remember(seal, { chosen: id })}
          />
        )}
        {assessment.ledger && <LedgerTables dossier={dossier} steps={assessment.ledger.steps} />}
        {compareWith && <ChangesView {...compareWith} />}
        {ORDER.map((verdict) => (
          <VerdictGroup key={verdict} verdict={verdict} context={context} />
        ))}
        <SealView
          seal={seal}
          checked={checked}
          tied={tied}
          onCheck={startCheck(seal, props.onCheck)}
          onTie={startTie(seal, props.onTie)}
          onSaveSteps={props.onSaveSteps}
        />
      </div>
      <Worksheet dossier={dossier} assessment={assessment} />
    </Sheet>
  );
};
