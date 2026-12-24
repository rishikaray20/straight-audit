import type { Change, PackData, Verdict } from '@straight-audit/core';
import { type CopyKey, isCopyKey, say, showMeasure } from '@straight-audit/core/copy';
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

const shown = (value: number | undefined, unit: Change['unit']) =>
  value === undefined ? {} : { value: unit ? showMeasure({ unit, value }) : String(value) };

/** A change without its numbers still has a sentence of its own, so no gap is ever shown. */
export const sayChange = ({ kind, label, before, after, unit }: Change): string => {
  const from = shown(before, unit).value;
  const to = shown(after, unit).value;
  const full: CopyKey = `change.${kind}`;
  const bare = `${full}.bare`;
  const needsFrom = kind === 'amount-changed' || kind === 'prominence-changed';
  const complete = to !== undefined && (!needsFrom || from !== undefined);
  return say(!complete && isCopyKey(bare) ? bare : full, { label, before: from ?? '', after: to ?? '' });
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
