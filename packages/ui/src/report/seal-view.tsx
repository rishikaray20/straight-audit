import type { VerifyProblem, VerifyResult } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { PrimaryButton } from '../parts/primary-button.tsx';
import { QuietButton } from '../parts/quiet-button.tsx';
import type { Checked } from './memory.ts';
import './seal-view.css';

const MOST_LISTED = 20;

const sayProblem = ({ kind, at }: VerifyProblem) => say(`problem.${kind}`, { at });

const Differences = ({ problems }: VerifyResult) => (
  <>
    <p class="seal-answer">
      {problems.length === 1 ? say('report.checked.bad.one') : say('report.checked.bad', { count: problems.length })}
    </p>
    <ul class="seal-problems">
      {problems.slice(0, MOST_LISTED).map((problem, index) => (
        <li key={index}>{sayProblem(problem)}</li>
      ))}
    </ul>
  </>
);

const Result = ({ checked }: { readonly checked: Checked }) => {
  if (checked === 'not-yet') return null;
  if (checked === 'working') return <p class="seal-answer">{say('report.checking')}</p>;
  if (checked === 'cannot') return <p class="seal-answer">{say('report.checked.cannot')}</p>;
  return checked.ok ? <p class="seal-answer">{say('report.checked.ok')}</p> : <Differences {...checked} />;
};

interface SealViewProps {
  readonly seal: string;
  readonly checked: Checked;
  readonly tied: boolean;
  readonly onCheck: (() => void) | undefined;
  readonly onTie: (() => void) | undefined;
  readonly onSaveSteps: (() => void) | undefined;
}

const Actions = ({ onCheck, onTie, onSaveSteps }: SealViewProps) => (
  <div class="seal-actions">
    {onTie && <PrimaryButton label={say('book.tie')} onPress={onTie} />}
    {onCheck && !onTie && <PrimaryButton label={say('report.check')} onPress={onCheck} />}
    {onCheck && onTie && <QuietButton label={say('report.check')} onPress={onCheck} />}
    {onSaveSteps && <QuietButton label={say('report.steps')} onPress={onSaveSteps} />}
    <QuietButton label={say('report.print')} onPress={() => window.print()} />
  </div>
);

/** The last link of the chain, what it proves and what it does not, and the check anyone can run. */
export const SealView = (props: SealViewProps) => (
  <section class="seal">
    <div class="seal-words">
      <h2>{say('report.seal')}</h2>
      <p class="seal-hash">{props.seal}</p>
      <p>{say('report.seal.means')}</p>
    </div>
    <div>
      <Actions {...props} />
      <div role="status" class="seal-status">
        {props.tied && (
          <p class="seal-answer">
            {say('book.tied')} {say('book.saved')}
          </p>
        )}
        <Result checked={props.checked} />
      </div>
    </div>
  </section>
);
