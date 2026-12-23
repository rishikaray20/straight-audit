// Lists the files a gate has to look at: everything tracked or about to be, plus built output.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BUILT = [
  'action/dist',
  'packages/extension/dist',
  'packages/runner/dist',
  'packages/site/dist',
  'packages/ui/dist',
  'artifacts',
];

export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

export const trackedFiles = () =>
  git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    .split('\0')
    .filter((path) => path && existsSync(path) && statSync(path).isFile());

export const builtFiles = () => BUILT.filter(existsSync).flatMap(walk);

export const allFiles = () => [...new Set([...trackedFiles(), ...builtFiles()])];

// latin1 keeps every byte, so an address inside a binary file is still found.
export const readBytes = (path) => readFileSync(path, 'latin1');
export const readText = (path) => readFileSync(path, 'utf8');

export const finish = (name, problems) => {
  for (const problem of problems) console.error(`${name}: ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log(`${name}: ok`);
};
