// Prints what one fee looks like at each stop on its way to the report. `docs/START_HERE.md` walks through it.
import { sayFinding, sayOrigin } from '../packages/core/src/copy/index.ts';
import { assess } from '../packages/core/src/index.ts';
import { demoJourney } from '../packages/core/test/fixtures/index.ts';

const LABEL = 'Platform fee';
const purchase = demoJourney();
const { ledger, findings } = assess({ purchase, answers: [] });

const row = purchase.observations.flatMap(({ rows }) => rows).find(({ label }) => label === LABEL);
const step = ledger.steps.find(({ observation }) => row.id.startsWith(`${observation}.`));
const [reading] = step.readings;
const part = ledger.components.find(({ firstRow }) => firstRow === row.id);
const finding = findings.find(({ records }) => records.includes(row.id));

console.log(`1. Capture   row ${row.id}: "${row.label}", ${row.amount} paise, added by ${row.origin.chain[0].name}`);
console.log(`2. Ledger    ${reading.rows.map(({ role, amount }) => `${role} ${amount}`).join(', ')}`);
console.log(`             left over: ${reading.remainder}`);
console.log(`3. Memory    shown before this step: ${part.shownBefore}. Chosen by the shopper: ${part.chosen}`);
console.log(`4. Detector  ${finding.pattern}, ${finding.strength}`);
console.log(`5. Words     ${sayFinding(finding)} ${sayOrigin(finding.origin)}`);
