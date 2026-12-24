import type { Dossier, Finding, Shot } from '@straight-audit/core';
import { say, sayCheck, sayFinding } from '@straight-audit/core/copy';
import { Mark } from '../parts/mark.tsx';
import { OriginView } from './origin-view.tsx';
import { PictureView } from './picture-view.tsx';
import './finding-view.css';

interface FindingViewProps {
  readonly dossier: Dossier;
  readonly finding: Finding;
  readonly shots: readonly Shot[];
  /** The id a knot on the thread leads to. */
  readonly anchor: string;
  readonly chosen: boolean;
}

/** One finding: what was seen, the picture of it, who put it there and how to look for yourself. */
export const FindingView = ({ dossier, finding, shots, anchor, chosen }: FindingViewProps) => (
  <article class="finding" id={anchor} tabIndex={-1} data-chosen={chosen ? '' : undefined}>
    <h4 class="finding-says">{sayFinding(finding)}</h4>
    <div class="finding-notes">
      <p class="finding-strength">
        <Mark verdict={finding.strength} />
        {say(`verdict.${finding.strength}`)}
      </p>
      <OriginView origin={finding.origin} />
      <div>
        <p class="finding-head">{say('report.howToCheck')}</p>
        <p>{sayCheck(finding)}</p>
      </div>
      <p class="finding-records">{say('report.records', { records: finding.records.join(', ') })}</p>
    </div>
    <PictureView dossier={dossier} finding={finding} shots={shots} />
  </article>
);
