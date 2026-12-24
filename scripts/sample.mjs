// Makes the sample report of the site: replays one practice shop with the command line, as a merchant would.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seededShop, startLab } from '../packages/lab/src/index.ts';
import { writePracticeFiles } from './practice-files.mjs';

/** A kurta for ₹1,299 that gets a gift option and a payment fee on the way, with a timer and a letter that asks twice. */
const SEED = Number(process.argv[2] ?? 1237);
const OUT = process.argv[3] ?? 'packages/site/public/sample/pack.html';
const PORT = 4600;
const NAME = 'Kapas Lane, a practice shop';
/** The command ends with 1 when it found something, and here it should. */
const FOUND = 1;

const run = (args) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('close', resolve);
  });

const folder = await mkdtemp(join(tmpdir(), 'straight-audit-sample-'));
const lab = await startLab(PORT);
try {
  const config = await writePracticeFiles(folder, lab, seededShop(SEED).journeys, NAME);
  await mkdir(join(OUT, '..'), { recursive: true });
  const ended = await run(['packages/runner/src/cli.ts', 'replay', '--config', config, '--out', OUT]);
  if (ended !== FOUND) throw new Error(`The replay ended with ${ended}. The sample should have something in it.`);
} finally {
  await lab.close();
  await rm(folder, { recursive: true });
}
