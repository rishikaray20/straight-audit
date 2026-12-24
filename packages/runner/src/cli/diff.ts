// `diff`: what is different between two packs of the same shop.
import { basename } from 'node:path';
import { type Change, diffPacks } from '@straight-audit/core';
import { say, sayChange } from '@straight-audit/core/copy';
import type { Command } from './args.ts';
import type { Desk } from './desk.ts';
import { EXIT, type Exit } from './exit.ts';
import { readSealed } from './files.ts';
import { asJson, asLines } from './print.ts';

const lineOf = (change: Change) => `${say(`pattern.${change.pattern}`)}: ${sayChange(change)}`;

export const diff = async ({ files, isJson }: Command, { print, sha256 }: Desk): Promise<Exit> => {
  const packs = [];
  for (const path of files) {
    const pack = await readSealed(path, sha256);
    if (pack === 'changed') {
      const problem = say('cli.packChanged', { file: basename(path) });
      print(isJson ? asJson({ exit: EXIT.somethingNew, problem }) : asLines([problem]));
      return EXIT.somethingNew;
    }
    packs.push(pack);
  }
  const [before, after] = packs;
  const changes = before && after ? diffPacks(before, after) : [];
  const exit = changes.some(({ breaks }) => breaks) ? EXIT.somethingNew : EXIT.nothingNew;
  const told = changes.map((change) => ({ ...change, says: sayChange(change) }));
  print(
    isJson ? asJson({ exit, changes: told }) : asLines(changes.length > 0 ? changes.map(lineOf) : [say('diff.none')]),
  );
  return exit;
};
