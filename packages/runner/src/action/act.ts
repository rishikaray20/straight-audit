// What the Action does in a merchant's own repository: replay, write the summary, keep the seal when asked.
import { appendFile } from 'node:fs/promises';
import { say } from '@straight-audit/core/copy';
import type { Desk } from '../cli/desk.ts';
import { EXIT, type Exit } from '../cli/exit.ts';
import { explain } from '../cli/main.ts';
import { plainLine } from '../cli/print.ts';
import { type Replayed, replayTo } from '../cli/replay.ts';
import { linesOf } from '../outcome/lines.ts';
import { stamp } from '../timers/clock.ts';
import { inLog } from './escape.ts';
import { saySeal, storeSeal } from './seal.ts';
import { problemIn, summaryOf } from './summary.ts';

/** The inputs of the Action and the few things it uses of the build, by the names action.yml gives them. */
export type Env = Readonly<Partial<Record<string, string>>>;

const optional = (name: string, value: string | undefined) => (value ? { [name]: value } : {});

const optionsFrom = (env: Env) => ({
  config: env.AUDIT_CONFIG || 'straight-audit.json',
  out: env.AUDIT_OUT || 'straight-audit-pack.html',
  ...optional('before', env.AUDIT_BEFORE),
  ...optional('history', env.AUDIT_HISTORY),
});

const write = async (file: string | undefined, text: string) => {
  if (file) await appendFile(file, text);
};

const writeOutputs = (env: Env, values: Readonly<Record<string, string | number>>) =>
  write(
    env.GITHUB_OUTPUT,
    Object.entries(values)
      .map(([name, value]) => `${name}=${plainLine(String(value))}\n`)
      .join(''),
  );

/** A tag or a pull request has no branch of this repository to push to. */
const branchOf = ({ GITHUB_REF = '' }: Env) => (GITHUB_REF.startsWith('refs/heads/') ? GITHUB_REF.slice(11) : '');

const sealNotes = async (env: Env, desk: Desk, { outcome }: Replayed): Promise<string[]> => {
  if (env.AUDIT_STORE_SEAL !== 'true') return [say('action.seal.meaning')];
  const file = env.AUDIT_SEAL_FILE || 'straight-audit-seals.txt';
  const branch = branchOf(env);
  const line = `${stamp(desk.clock.now())} ${outcome.seal}`;
  const isStored = await storeSeal({ folder: env.GITHUB_WORKSPACE || '.', file, branch, line });
  return [saySeal(isStored, { file, branch })];
};

const report = async (env: Env, desk: Desk, replayed: Replayed): Promise<Exit> => {
  const { outcome, file } = replayed;
  const unfinished = outcome.exit === EXIT.notFinished ? [say('action.unfinished')] : [];
  const notes = [...unfinished, ...(await sealNotes(env, desk, replayed))];
  await write(env.GITHUB_STEP_SUMMARY, summaryOf(outcome, notes));
  await writeOutputs(env, { pack: file, seal: outcome.seal, result: outcome.exit });
  desk.print(`${linesOf(outcome, file).map(inLog).join('\n')}\n`);
  return outcome.exit;
};

export const act = async (env: Env, desk: Desk): Promise<Exit> => {
  try {
    return await report(env, desk, await replayTo(desk, { options: optionsFrom(env) }));
  } catch (error) {
    const problem = explain(error);
    if (problem === null) throw error;
    await write(env.GITHUB_STEP_SUMMARY, problemIn(problem));
    await writeOutputs(env, { result: EXIT.wrongUse });
    desk.print(`${[say('action.setup'), problem].map(inLog).join('\n')}\n`);
    return EXIT.wrongUse;
  }
};
