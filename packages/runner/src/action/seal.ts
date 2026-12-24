// Writes the seal of a pack into the merchant's own history. It then stands somewhere the pack cannot reach.
import { execFile } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { say } from '@straight-audit/core/copy';
import { plainLine } from '../cli/print.ts';

const run = promisify(execFile);

export interface SealNote {
  readonly folder: string;
  readonly file: string;
  readonly branch: string;
  readonly line: string;
}

/** The name GitHub gives to its own commits in a workflow. */
const WRITER = [
  ...['-c', 'user.name=github-actions[bot]'],
  ...['-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com'],
];

/** Only this one file is committed, whatever else the job has changed. */
export const storeSeal = async ({ folder, file, branch, line }: SealNote): Promise<boolean> => {
  if (branch === '') return false;
  const git = (...args: string[]) => run('git', args, { cwd: folder });
  try {
    await appendFile(`${folder}/${file}`, `${plainLine(line)}\n`);
    await git('add', '--', file);
    await git(...WRITER, 'commit', '--only', '-m', 'chore: store the seal of the latest audit', '--', file);
    await git('push', 'origin', `HEAD:refs/heads/${branch}`);
    return true;
  } catch {
    return false;
  }
};

export const saySeal = (isStored: boolean, { file, branch }: Pick<SealNote, 'file' | 'branch'>): string =>
  isStored ? say('action.seal.stored', { file, branch }) : say('action.seal.refused');
