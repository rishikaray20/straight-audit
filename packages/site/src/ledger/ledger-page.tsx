import type { Assessment } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { GlidingTabs, Mark, PrimaryButton } from '@straight-audit/ui';
import type { Filter, View } from '../journey/view.ts';
import { countOf, type LedgerRow, sayCount, sayHint, toRows } from './rows.ts';

const FILTERS: readonly (readonly [Filter, string])[] = [
  ['all', say('book.all')],
  ['found', say('verdict.found')],
  ['needs-eyes', say('verdict.needs-eyes')],
  ['straight', say('verdict.straight')],
  ['loose-end', say('verdict.loose-ends')],
];

const optionsFor = (rows: readonly LedgerRow[]) =>
  FILTERS.map(([id, name]) => ({ id, label: id === 'all' ? name : `${name} ${countOf(rows, id)}` }));

const Row = ({ row, filter }: { readonly row: LedgerRow; readonly filter: Filter }) => (
  <li class="entry" data-aside={filter !== 'all' && filter !== row.verdict ? '' : undefined}>
    <Mark verdict={row.verdict} />
    <div>
      <h3>{row.name}</h3>
      <p>
        <span class="heard">{`${say(`verdict.${row.verdict}`)}. `}</span>
        {row.says}
      </p>
    </div>
  </li>
);

interface LedgerPageProps {
  readonly assessment: Assessment;
  readonly view: View;
  readonly onTie: () => void;
}

/** The page of the book: all thirteen patterns, what was said about each, and what is still loose. */
export const LedgerPage = ({ assessment, view, onTie }: LedgerPageProps) => {
  const rows = toRows(assessment);
  const filter = view.filter.value;
  return (
    <div class="page" data-on="page">
      <h2>{sayCount(rows)}</h2>
      <GlidingTabs
        label={say('book.filter')}
        options={optionsFor(rows)}
        chosen={filter}
        onChoose={(chosen) => {
          view.filter.value = chosen;
        }}
        look="pill"
      />
      <ul class="entries">
        {rows.map((row) => (
          <Row key={row.pattern} row={row} filter={filter} />
        ))}
      </ul>
      <div class="page-foot">
        <p>{sayHint(assessment)}</p>
        <PrimaryButton label={say('book.tie')} onPress={onTie} />
      </div>
    </div>
  );
};
