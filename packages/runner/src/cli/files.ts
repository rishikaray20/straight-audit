// Reads what the merchant wrote and what earlier runs left. Everything is checked before it is used.
import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import {
  type AuditConfig,
  auditConfig,
  ContractError,
  type Journey,
  journeysOf,
  openPack,
  type PackData,
  packData,
  type ReplayScript,
  readPackFile,
  replayScript,
  type Sha256,
  verifyPack,
} from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { hostOf, isListed } from '../replay/hosts.ts';
import { WrongUse } from './exit.ts';

export const readText = async (path: string): Promise<string> => {
  try {
    return await readFile(path, 'utf8');
  } catch {
    throw new WrongUse(say('cli.noFile', { file: basename(path) }));
  }
};

const unusable = (path: string, why: string) => new WrongUse(say('cli.badFile', { file: basename(path), why }));

const readData = async <T>(path: string, { parse }: { readonly parse: (value: unknown) => T }): Promise<T> => {
  const text = await readText(path);
  try {
    return parse(JSON.parse(text));
  } catch (error) {
    throw unusable(path, error instanceof ContractError ? error.message : say('cli.notJson'));
  }
};

export interface Plan {
  readonly config: AuditConfig;
  readonly scripts: readonly ReplayScript[];
}

/** Journeys are named from where the config lies, so it can be moved together with them. */
export const readPlan = async (configPath: string): Promise<Plan> => {
  const config = await readData(configPath, auditConfig);
  const scripts: ReplayScript[] = [];
  for (const name of config.journeys) {
    const path = resolve(dirname(configPath), name);
    const script = await readData(path, replayScript);
    if (scripts.some(({ purpose }) => purpose === script.purpose)) {
      throw unusable(path, say('cli.twoOfAKind', { purpose: script.purpose }));
    }
    if (!isListed(config.hosts, script.site)) {
      throw unusable(path, say('cli.notListed', { host: hostOf(script.site) || script.site }));
    }
    scripts.push(script);
  }
  return { config, scripts };
};

/** A pack that was changed proves nothing, so nothing is compared with it. */
export const readSealed = async (path: string, sha256: Sha256): Promise<PackData | 'changed'> => {
  const text = readPackFile(await readText(path));
  if (text === '') throw new WrongUse(say('cli.noPack', { file: basename(path) }));
  const { ok } = await verifyPack(text, sha256);
  return ok ? packData.parse(JSON.parse(text)) : 'changed';
};

/** Packs of earlier days. Anything else in the folder, and any pack that was changed, is left out. */
export const readHistory = async (folder: string, sha256: Sha256): Promise<(readonly Journey[])[]> => {
  const names = await readdir(folder).catch(() => {
    throw new WrongUse(say('cli.noFile', { file: basename(folder) }));
  });
  const packs: (readonly Journey[])[] = [];
  for (const name of names.filter((one) => one.endsWith('.html')).sort()) {
    const pack = await readSealed(join(folder, name), sha256).catch(() => 'changed' as const);
    if (pack === 'changed') continue;
    packs.push(journeysOf(openPack(pack).dossier));
  }
  return packs;
};
