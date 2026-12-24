import { type BillReading, type Dossier, formatRupees, type LedgerRow, type StepLedger } from '@straight-audit/core';
import { type CopyKey, say } from '@straight-audit/core/copy';
import { observationAt } from './refs.ts';
import './ledger-table.css';

const roleOf = ({ role, sign }: LedgerRow) => {
  const name = say(`role.${role}`);
  return sign === 0 && role !== 'unread' ? say('ledger.notCounted', { role: name }) : name;
};

const amountOf = ({ amount, sign }: LedgerRow) => `${sign < 0 ? '\u2212' : ''}${formatRupees(amount)}`;

interface LineProps {
  readonly label: string;
  readonly role: string;
  readonly amount: string;
}
const Line = ({ label, role, amount }: LineProps) => (
  <tr>
    <th scope="row">{label}</th>
    <td>{role}</td>
    <td class="ledger-amount">{amount}</td>
  </tr>
);

const Head = () => (
  <thead>
    <tr>
      <th scope="col">{say('ledger.label')}</th>
      <th scope="col">{say('ledger.role')}</th>
      <th scope="col" class="ledger-amount">
        {say('ledger.amount')}
      </th>
    </tr>
  </thead>
);

interface ReadingProps {
  readonly reading: BillReading;
  readonly caption: string;
}

/** One way of adding up a bill: each row, then the total, then whatever is left over. */
const Reading = ({ reading: { rows, total, remainder }, caption }: ReadingProps) => (
  <table class="ledger">
    <caption>{caption}</caption>
    <Head />
    <tbody>
      {rows
        .filter(({ role }) => role !== 'total')
        .map((row) => (
          <Line key={row.row} label={row.label} role={roleOf(row)} amount={amountOf(row)} />
        ))}
    </tbody>
    <tfoot>
      <tr>
        <th scope="row" colSpan={2}>
          {say('ledger.total')}
        </th>
        <td class="ledger-amount">{formatRupees(total)}</td>
      </tr>
      {remainder !== 0 && (
        <tr class="ledger-left">
          <th scope="row" colSpan={2}>
            {say('ledger.remainder')}
          </th>
          <td class="ledger-amount">{formatRupees(remainder)}</td>
        </tr>
      )}
    </tfoot>
  </table>
);

interface RowsProps {
  readonly dossier: Dossier;
  readonly step: StepLedger;
}

/** The rows of a step whose bill could not be read, as they were seen. */
const RowsSeen = ({ dossier, step }: RowsProps) => {
  const rows = observationAt(dossier, step.observation)?.rows ?? [];
  return (
    <>
      <p>{say('ledger.noTotal')}</p>
      {rows.length > 0 && (
        <table class="ledger">
          <caption class="unseen">{say(`stage.${step.stage}`)}</caption>
          <Head />
          <tbody>
            {rows.map(({ id, label, amount }) => (
              <Line key={id} label={label} role={say('role.unread')} amount={formatRupees(amount)} />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};

const READINGS: readonly CopyKey[] = ['ledger.reading.one', 'ledger.reading.two'];
const captionOf = (index: number, { readings, stage }: StepLedger) =>
  say(readings.length > 1 ? (READINGS[index] ?? 'ledger.reading.two') : `stage.${stage}`);

export const LedgerTables = ({
  dossier,
  steps,
}: {
  readonly dossier: Dossier;
  readonly steps: readonly StepLedger[];
}) => (
  <details class="ledgers">
    <summary>
      <span class="when-shut">{say('thread.asTable')}</span>
      <span class="when-open">{say('ledger.title')}</span>
    </summary>
    {steps.length === 0 && <p>{say('ledger.none')}</p>}
    <div class="ledger-steps">
      {steps.map((step) => (
        <section key={step.observation} class="ledger-step">
          <h3>
            {say(`stage.${step.stage}`)} <span class="ledger-ref">{step.observation}</span>
          </h3>
          {step.readings.length === 0 && <RowsSeen dossier={dossier} step={step} />}
          {step.readings.map((reading, index) => (
            <Reading key={READINGS[index]} reading={reading} caption={captionOf(index, step)} />
          ))}
        </section>
      ))}
    </div>
  </details>
);
