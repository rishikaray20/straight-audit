// Reads a bill typed on the command line and prints what each line is taken for. For trying out words.
//   node scripts/read-bill.mjs "Kurta 1299" "Platform fee 29" "Total 1328"
import { readLedger } from '../packages/core/src/index.ts';
import { makeJourney, makeObservation, rupees } from '../packages/core/test/fixtures/index.ts';

const LINE = /^(?<label>.*\S)\s+(?<minus>-?)(?<amount>\d+(?:\.\d\d)?)$/;

const rowOf = (line) => {
  const parts = LINE.exec(line)?.groups;
  if (!parts) throw new Error(`"${line}" should be a name and an amount, such as "Kurta 1299".`);
  return { label: parts.label, amount: rupees(Number(parts.amount)), minus: parts.minus === '-' };
};

const lines = process.argv.slice(2);
if (lines.length === 0) throw new Error('Type a bill: node scripts/read-bill.mjs "Kurta 1299" "Total 1299"');

const { steps } = readLedger(makeJourney([makeObservation(0, 'payment', { rows: lines.map(rowOf) })]));
const [step] = steps;
const [reading] = step.readings;
for (const { label, role, amount } of reading?.rows ?? []) console.log(`${label}: ${role}, ${amount} paise`);
console.log(reading ? `left over: ${reading.remainder} paise` : `not read: ${step.state}`);
