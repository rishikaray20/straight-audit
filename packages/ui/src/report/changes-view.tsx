import type { Change, PackData, Verdict } from '@straight-audit/core';
import { say, sayChange } from '@straight-audit/core/copy';
import { Mark } from '../parts/mark.tsx';
import { patternName } from './journey-thread.ts';
import { showDay } from './show.ts';
import './changes-view.css';

/** An earlier pack, and what is different in this one. */
export interface Comparison {
  readonly pack: PackData;
  readonly changes: readonly Change[];
}

type Sort = 'new' | 'changed' | 'resolved';
const SORTS: readonly Sort[] = ['new', 'changed', 'resolved'];
const SORT_OF: Readonly<Record<Change['kind'], Sort>> = {
  'new-fee': 'new',
  'new-item': 'new',
  'new-finding': 'new',
  'amount-changed': 'changed',
  'deadline-moved': 'changed',
  'prominence-changed': 'changed',
  resolved: 'resolved',
};

const markOf = ({ kind, breaks }: Change): Verdict => {
  if (kind === 'resolved') return 'straight';
  return breaks ? 'found' : 'needs-eyes';
};

const ChangeLine = ({ change }: { readonly change: Change }) => (
  <li class="line">
    <Mark verdict={markOf(change)} />
    <p class="change-says">{sayChange(change)}</p>
    <p>{patternName(change.pattern)}</p>
  </li>
);

const dayOf = ({ records }: PackData) => {
  const [first] = records;
  const at = first?.payload.kind === 'start' ? first.payload.journeys[0]?.startedAt : undefined;
  return at === undefined ? null : showDay(at);
};

export const ChangesView = ({ pack, changes }: Comparison) => {
  const day = dayOf(pack);
  return (
    <section class="group changes">
      <header class="group-head">
        <h2>{say('report.compare.title')}</h2>
        {day && <p>{say('report.compare.line', { day })}</p>}
        {changes.length === 0 && <p>{say('report.compare.none')}</p>}
      </header>
      {SORTS.map((sort) => {
        const own = changes.filter(({ kind }) => SORT_OF[kind] === sort);
        return own.length === 0 ? null : (
          <section key={sort} class="changes-sort" data-sort={sort}>
            <h3>
              {say(`report.compare.${sort}`)} {own.length}
            </h3>
            <ul class="lines">
              {own.map((change, index) => (
                <ChangeLine key={index} change={change} />
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
};
