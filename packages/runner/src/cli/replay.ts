// `replay`: plays the journeys, tries the timers, seals the pack and says what came out.
import { writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import type { PackData } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import type { Browser } from 'playwright';
import { type Audit, runAudit } from '../audit/audit.ts';
import { readKit, readViewer } from '../audit/kit.ts';
import { asFile, sealAudit } from '../audit/seal.ts';
import { linesOf } from '../outcome/lines.ts';
import { type Outcome, outcomeOf } from '../outcome/outcome.ts';
import { PATIENCE } from '../replay/settle.ts';
import type { Command } from './args.ts';
import type { Desk } from './desk.ts';
import { type Exit, WrongUse } from './exit.ts';
import { type Plan, readHistory, readPlan, readSealed } from './files.ts';
import { asJson, asLines } from './print.ts';

const openBrowser = async ({ launch }: Desk): Promise<Browser> => {
  try {
    return await launch();
  } catch {
    throw new WrongUse(say('cli.noBrowser'));
  }
};

/** Here the runner always stops at a phone code. There is no option, file or variable that changes it. */
const audit = async (desk: Desk, plan: Plan, history: Command['options']['history']): Promise<Audit> => {
  const packs = history === undefined ? [] : await readHistory(history, desk.sha256);
  const kit = await readKit(desk.places);
  const browser = await openBrowser(desk);
  try {
    const { clock, wait, sha256 } = desk;
    return await runAudit(
      {
        ...{ browser, kit, clock, wait, sha256 },
        patience: PATIENCE,
        atPhoneCode: 'stop',
        recordingOf: (_, full) => full,
      },
      { ...plan, history: packs },
    );
  } finally {
    await browser.close();
  }
};

const earlierPack = async (path: string | undefined, { sha256 }: Desk): Promise<PackData | null> => {
  if (path === undefined) return null;
  const pack = await readSealed(path, sha256);
  if (pack === 'changed') throw new WrongUse(say('cli.packChanged', { file: basename(path) }));
  return pack;
};

export interface Replayed {
  readonly outcome: Outcome;
  readonly file: string;
}

export const replayTo = async (desk: Desk, { options }: Pick<Command, 'options'>): Promise<Replayed> => {
  const { config = '', out = 'pack.html', before, history } = options;
  // Whatever is missing is said before a browser is started.
  const [plan, viewer, earlier] = await Promise.all([
    readPlan(config),
    readViewer(desk.places),
    earlierPack(before, desk),
  ]);
  const audited = await audit(desk, plan, history);
  const pack = await sealAudit(audited, desk.version, desk.sha256);
  const outcome = outcomeOf({ audit: audited, plan, pack, before: earlier });
  await writeFile(out, asFile(pack, viewer, outcome.site)).catch(() => {
    throw new WrongUse(say('cli.noFile.write', { file: basename(out) }));
  });
  return { outcome, file: out };
};

export const replay = async (command: Command, desk: Desk): Promise<Exit> => {
  const { outcome, file } = await replayTo(desk, command);
  desk.print(command.isJson ? asJson({ ...outcome, pack: file }) : asLines(linesOf(outcome, file)));
  return outcome.exit;
};
