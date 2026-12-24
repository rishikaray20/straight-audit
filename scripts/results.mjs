// Measures the tool against the practice shop and writes docs/RESULTS.md and docs/results.json.
// A word after the command plays only the cases whose id holds it, and prints instead of writing.
// With --page it writes docs/RESULTS.md again from the stored measurements and plays nothing.
// With --held-out it measures the held-out cases, which can be done once, and writes docs/held-out.json.
import { readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { measureHeldOut, runAll } from '../packages/runner/bench/results/run-all.ts';
import { writeUp } from '../packages/runner/bench/results/write-up.ts';

const [only = ''] = process.argv.slice(2);

const part = async (path) => {
  try {
    return await readFile(path, 'utf8');
  } catch {
    throw new Error(`${path} is missing. Run make build first.`);
  }
};

const [collector, helper, painter] = await Promise.all([
  part('packages/capture/dist/page.js'),
  part('packages/runner/dist/helper.js'),
  part('packages/runner/dist/painter.js'),
]);
const HELD_OUT = 'docs/held-out.json';
const kit = { collector, helper, painter };
const atOnce = Math.max(2, availableParallelism());
const heldOut = JSON.parse(await readFile(HELD_OUT, 'utf8').catch(() => 'null'));

if (only === '--held-out') {
  if (heldOut)
    throw new Error(`The held-out cases were measured on ${heldOut.date}. A second time would not be the same.`);
  const measured = await measureHeldOut({ kit, atOnce });
  await writeFile(HELD_OUT, `${JSON.stringify(measured, null, 1)}\n`, { flag: 'wx' });
  console.log(`held-out: ${measured.cases.length} cases, see ${HELD_OUT}`);
} else if (only === '--page') {
  const stored = JSON.parse(await readFile('docs/results.json', 'utf8'));
  await writeFile('docs/RESULTS.md', writeUp({ ...stored, heldOut }));
  console.log('results: the page is written again from the stored measurements');
} else {
  const results = await runAll({ kit, only, atOnce }, heldOut);
  const page = writeUp(results);
  if (only === '') {
    // The first measurement has a file of its own.
    await writeFile('docs/results.json', `${JSON.stringify({ ...results, heldOut: HELD_OUT }, null, 1)}\n`);
    await writeFile('docs/RESULTS.md', page);
    console.log(`results: ${results.cases.length} cases in ${results.seconds} s, see docs/RESULTS.md`);
  } else {
    console.log(page);
  }
}
