// Reads the command line. Everything it does not know is refused, so a misspelt option is never ignored.
import { parseArgs } from 'node:util';
import { type CopyKey, say } from '@straight-audit/core/copy';
import { WrongUse } from './exit.ts';

export const COMMANDS = ['replay', 'verify', 'diff', 'lab'] as const;
export type CommandName = (typeof COMMANDS)[number];

interface Takes {
  readonly options: readonly string[];
  readonly needs: readonly string[];
  readonly files: 0 | 1 | 2;
}
const TAKES: Readonly<Record<CommandName, Takes>> = {
  replay: { options: ['config', 'out', 'before', 'history'], needs: ['config'], files: 0 },
  verify: { options: [], needs: [], files: 1 },
  diff: { options: [], needs: [], files: 2 },
  lab: { options: ['port'], needs: [], files: 0 },
};
const FILES: readonly CopyKey[] = ['cli.files.none', 'cli.files.one', 'cli.files.two'];

export const USAGE = [
  'straight-audit replay --config straight-audit.json [--out pack.html] [--before last.html] [--history folder] [--json]',
  'straight-audit verify <pack.html> [--json]',
  'straight-audit diff <before.html> <after.html> [--json]',
  'straight-audit lab [--port 4600] [--json]',
];

export interface Command {
  readonly name: CommandName;
  readonly files: readonly string[];
  readonly options: Readonly<Partial<Record<string, string>>>;
  readonly isJson: boolean;
}

const isCommand = (name: string): name is CommandName => (COMMANDS as readonly string[]).includes(name);

interface Parts {
  readonly values: Readonly<Record<string, string | boolean | undefined>>;
  readonly positionals: readonly string[];
}

const split = (rest: readonly string[], { options }: Takes): Parts => {
  const known = Object.fromEntries(options.map((name) => [name, { type: 'string' as const }]));
  try {
    return parseArgs({
      args: [...rest],
      options: { ...known, json: { type: 'boolean' } },
      ...{ allowPositionals: true, strict: true },
    });
  } catch {
    const named = rest.find(
      (part) => part.startsWith('-') && !['--json', ...options.map((one) => `--${one}`)].includes(part),
    );
    throw new WrongUse(say('cli.badOption', { name: named ?? rest.at(-1) ?? '' }));
  }
};

export const readArgs = ([name = '', ...rest]: readonly string[]): Command => {
  if (!isCommand(name)) throw new WrongUse(name === '' ? say('cli.noCommand') : say('cli.unknownCommand', { name }));
  const takes = TAKES[name];
  const { values, positionals } = split(rest, takes);
  const missing = takes.needs.find((needed) => !values[needed]);
  if (missing) throw new WrongUse(say('cli.needsOption', { name: `--${missing}` }));
  if (positionals.length !== takes.files) throw new WrongUse(say(FILES[takes.files] ?? 'cli.files.none'));
  const { json, ...options } = values;
  return { name, files: positionals, options: options as Command['options'], isJson: json === true };
};
