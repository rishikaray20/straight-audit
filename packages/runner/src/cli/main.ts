// One command, one exit code. Whatever goes wrong is said in a sentence, never in a stack.
import { say } from '@straight-audit/core/copy';
import { MissingFile } from '../audit/kit.ts';
import { type Command, type CommandName, readArgs, USAGE } from './args.ts';
import type { Desk } from './desk.ts';
import { diff } from './diff.ts';
import { EXIT, type Exit, WrongUse } from './exit.ts';
import { lab } from './lab.ts';
import { asJson, asLines } from './print.ts';
import { replay } from './replay.ts';
import { verify } from './verify.ts';

const COMMANDS: Readonly<Record<CommandName, (command: Command, desk: Desk) => Promise<Exit>>> = {
  replay,
  verify,
  diff,
  lab,
};

/** Null for a mistake in this program, which must not look like a mistake in the way it was used. */
export const explain = (error: unknown): string | null => {
  if (error instanceof WrongUse) return error.message;
  return error instanceof MissingFile ? say('cli.missingPart', { file: error.file }) : null;
};

const usageLines = (problem: string) => [problem, say('cli.usage'), ...USAGE.map((line) => `  ${line}`)];

export const main = async (argv: readonly string[], desk: Desk): Promise<Exit> => {
  const isJson = argv.includes('--json');
  const refuse = (problem: string, lines: readonly string[]): Exit => {
    desk.print(isJson ? asJson({ exit: EXIT.wrongUse, problem }) : asLines(lines));
    return EXIT.wrongUse;
  };
  let command: Command;
  try {
    command = readArgs(argv);
  } catch (error) {
    const problem = explain(error);
    if (problem === null) throw error;
    return refuse(problem, usageLines(problem));
  }
  try {
    return await COMMANDS[command.name](command, desk);
  } catch (error) {
    const problem = explain(error);
    if (problem === null) throw error;
    return refuse(problem, [problem]);
  }
};
