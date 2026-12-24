// Runs every benchmark in packages/*/bench and keeps what each one prints. The numbers to quote come from the
// machines of GitHub Actions, whose processor is written beside them.
import { spawn } from 'node:child_process';
import { globSync, mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus, totalmem } from 'node:os';

const LEAST_RUNS = 10;
/** Scores pages and times nothing. It is run by `make audit`. */
const NOT_TIMED = 'packages/site/bench/lighthouse.mjs';

const run = (path) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (part) => {
      text += part;
    });
    child.on('error', reject);
    child.on('close', (exit) => resolve({ text: text.trim(), exit }));
  });

/** A benchmark that missed its own limit ends with an error and has still measured something. */
const measure = async (path) => {
  const { text, exit } = await run(path);
  if (text === '' && exit === 0) return [];
  if (text === '') throw new Error(`${path} ended with ${exit} and printed nothing`);
  const measured = JSON.parse(text);
  if (measured.runs < LEAST_RUNS) throw new Error(`${path} ran ${measured.runs} times, and ${LEAST_RUNS} is the least`);
  return [{ path, exit, ...measured }];
};

const paths = globSync('packages/*/bench/*.mjs')
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path !== NOT_TIMED)
  .sort();
const benchmarks = [];
// One after the other: two at a time would each measure the other.
for (const path of paths) benchmarks.push(...(await measure(path)));

const machine = {
  host: process.env.GITHUB_ACTIONS === 'true' ? 'GitHub Actions' : 'a development machine',
  runner: process.env.RUNNER_OS ? `${process.env.RUNNER_OS} ${process.env.RUNNER_ARCH}` : null,
  processor: cpus()[0]?.model.trim() ?? 'unknown',
  cores: availableParallelism(),
  memoryGb: Math.round(totalmem() / 2 ** 30),
};
mkdirSync('artifacts', { recursive: true });
writeFileSync(
  'artifacts/bench.json',
  `${JSON.stringify({ schema: 1, date: new Date().toISOString().slice(0, 10), machine, benchmarks }, null, 2)}\n`,
);

const ratios = (value, way = '') =>
  Object.entries(value).flatMap(([name, inner]) => {
    if (inner === null || typeof inner !== 'object') return [];
    return typeof inner.ratio === 'number' ? [`${way}${name} ${inner.ratio}`] : ratios(inner, `${way}${name} `);
  });
const sayMissed = (missed) => (missed.length === 0 ? 'every limit is met' : `over the limit: ${missed.join(', ')}`);
const summaryOf = ({ target, missed, ...rest }) =>
  missed ? sayMissed(missed) : `${ratios(rest).join(', ')} times the floor, target ${target}`;
console.log(`bench: ${machine.host}, ${machine.processor}, ${machine.cores} cores, see artifacts/bench.json`);
for (const benchmark of benchmarks) console.log(`  ${benchmark.path}: ${summaryOf(benchmark)}`);
