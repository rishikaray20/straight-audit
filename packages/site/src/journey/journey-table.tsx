import { formatRupees } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { Addition, Story } from './story.ts';

interface JourneyTableProps {
  readonly names: readonly string[];
  readonly story: Story | null;
  readonly shown: boolean;
}

const Added = ({ addition }: { readonly addition: Addition }) => (
  <li>
    <strong>{`+${formatRupees(addition.amount)}`}</strong> {addition.says} {addition.by}
  </li>
);

/** The facts the thread shows, as rows. It is always there for people who hear the page. */
export const JourneyTable = ({ names, story, shown }: JourneyTableProps) => (
  <div class="facts" data-on="page" data-shown={shown ? '' : undefined}>
    <table>
      <caption>{say('thread.table.caption')}</caption>
      <thead>
        <tr>
          <th scope="col">{say('thread.table.step')}</th>
          <th scope="col">{say('thread.table.added')}</th>
          <th scope="col">{say('thread.table.total')}</th>
        </tr>
      </thead>
      <tbody>
        {(story?.stops ?? []).map(({ total }, index) => {
          const added = (story?.additions ?? []).filter(({ stop }) => stop === index);
          return (
            <tr key={names[index]}>
              <th scope="row">{names[index]}</th>
              <td>
                {added.length === 0 ? (
                  say('thread.table.nothing')
                ) : (
                  <ul>
                    {added.map((addition) => (
                      <Added key={addition.id} addition={addition} />
                    ))}
                  </ul>
                )}
              </td>
              <td>{formatRupees(total)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
