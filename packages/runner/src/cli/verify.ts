// `verify`: works out the whole chain again and runs the detectors on what was stored.
import { basename } from 'node:path';
import {
  openPackFile,
  type PackPage,
  packData,
  type VerifyProblem,
  type VerifyResult,
  verifyPack,
} from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { readViewer } from '../audit/kit.ts';
import type { Command } from './args.ts';
import type { Desk } from './desk.ts';
import { EXIT, type Exit } from './exit.ts';
import { readText } from './files.ts';
import { asJson, asLines } from './print.ts';

const headline = (count: number) =>
  count === 1 ? say('report.checked.bad.one') : say('report.checked.bad', { count });

const sayProblem = ({ kind, at }: VerifyProblem) => `  ${say(`problem.${kind}`, { at })}`;

/** Set when the file was made by another version, whose page cannot be compared with the one of this version. */
interface Checked extends VerifyResult {
  readonly madeBy: string | null;
}

const linesOf = ({ ok, seal, problems, madeBy }: Checked, file: string): string[] =>
  ok
    ? [
        madeBy === null ? say('verify.ok', { file }) : say('verify.otherVersion', { file, version: madeBy }),
        say('replay.seal', { seal: seal ?? '' }),
      ]
    : [headline(problems.length), ...problems.map(sayProblem)];

const versionIn = (text: string): string => {
  const [first] = packData.parse(JSON.parse(text)).records;
  return first?.payload.kind === 'start' ? first.payload.version : '';
};

/** The records are sealed, and the page that draws them is not. It could say something else than they do. */
const checkPage = async (page: PackPage, result: VerifyResult, { places, version }: Desk): Promise<Checked> => {
  const own = await readViewer(places);
  if (page.script === own.script && page.style === own.style) return { ...result, madeBy: null };
  const made = versionIn(page.text);
  if (made !== version) return { ...result, madeBy: made };
  return { ...result, ok: false, problems: [{ kind: 'page-changed', at: 'file' }], madeBy: null };
};

export const verify = async ({ files, isJson }: Command, desk: Desk): Promise<Exit> => {
  const [path = ''] = files;
  const page = openPackFile(await readText(path));
  const records = await verifyPack(page?.text ?? '', desk.sha256);
  const result = page && records.ok ? await checkPage(page, records, desk) : { ...records, madeBy: null };
  const exit = result.ok ? EXIT.nothingNew : EXIT.somethingNew;
  desk.print(isJson ? asJson({ exit, ...result }) : asLines(linesOf(result, basename(path))));
  return exit;
};
