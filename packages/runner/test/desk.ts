// A desk for tests: what is printed is kept, packs go to a folder that is thrown away, and no browser is opened
// unless the test brings one.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildPack, type Dossier, packFile } from '@straight-audit/core';
import { afterAll } from 'vitest';
import type { Places } from '../src/audit/kit.ts';
import type { Desk } from '../src/cli/desk.ts';
import { main } from '../src/cli/main.ts';
import { sha256 } from '../src/hash.ts';
import { REAL_CLOCK } from '../src/timers/clock.ts';

const HASH = `${'A'.repeat(43)}=`;
const VIEWER = { script: '', style: '', scriptHash: HASH, styleHash: HASH };

export const packOf = async (dossier: Dossier): Promise<string> =>
  packFile({ data: await buildPack({ dossier, shots: [], version: '0.0.0' }, sha256), ...VIEWER, title: 'Pack' });

export interface Folder {
  readonly path: (name: string) => string;
  readonly write: (name: string, text: string) => Promise<string>;
}

export const tempFolder = async (): Promise<Folder> => {
  const folder = await mkdtemp(join(tmpdir(), 'straight-audit-'));
  afterAll(() => rm(folder, { recursive: true, force: true }));
  const path = (name: string) => join(folder, name);
  return {
    path,
    async write(name, text) {
      await writeFile(path(name), text);
      return path(name);
    },
  };
};

export const placesIn = ({ path }: Folder): Places => {
  const at = (name: string) => pathToFileURL(path(name));
  return {
    collector: at('page.js'),
    helper: at('helper.js'),
    painter: at('painter.js'),
    viewerScript: at('viewer.js'),
    viewerStyle: at('viewer.css'),
    viewerHashes: at('viewer.json'),
  };
};

export const writeParts = async (
  { write }: Folder,
  { collector, helper, painter }: Readonly<Record<'collector' | 'helper' | 'painter', string>>,
): Promise<void> => {
  await write('page.js', collector);
  await write('helper.js', helper);
  await write('painter.js', painter);
  await write('viewer.js', '');
  await write('viewer.css', '');
  await write('viewer.json', JSON.stringify({ scriptHash: HASH, styleHash: HASH }));
};

export interface Ran {
  readonly exit: number;
  readonly text: string;
}

export const deskIn = (folder: Folder): Omit<Desk, 'print'> => ({
  places: placesIn(folder),
  lab: new URL('../../lab/src/index.ts', import.meta.url),
  version: '0.0.0',
  sha256,
  launch: () => Promise.reject(new Error('no browser in this test')),
  clock: REAL_CLOCK,
  wait: async () => undefined,
});

export const run = async (folder: Folder, argv: readonly string[], over: Partial<Desk> = {}): Promise<Ran> => {
  const printed: string[] = [];
  const exit = await main(argv, { ...deskIn(folder), print: (text) => void printed.push(text), ...over });
  return { exit, text: printed.join('') };
};
