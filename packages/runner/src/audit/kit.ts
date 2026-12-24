// The files the runner needs beside its own code. In the repository they are built into several folders, and
// in the Action they lie next to the program, so where they are is passed in.
import { readFile } from 'node:fs/promises';

export interface Places {
  /** Capture's collector, the runner's helper, and the painter for the blank page. */
  readonly collector: URL;
  readonly helper: URL;
  readonly painter: URL;
  /** The report that is packed around the data. */
  readonly viewerScript: URL;
  readonly viewerStyle: URL;
  readonly viewerHashes: URL;
}
export interface Kit {
  readonly collector: string;
  readonly helper: string;
  readonly painter: string;
}
export interface Viewer {
  readonly script: string;
  readonly style: string;
  readonly scriptHash: string;
  readonly styleHash: string;
}

/** Carries the name of the file that is not there, and leaves the sentence to whoever prints it. */
export class MissingFile extends Error {
  readonly file: string;
  constructor(file: string) {
    super(`missing ${file}`);
    this.name = 'MissingFile';
    this.file = file;
  }
}

const read = async (place: URL): Promise<string> => {
  try {
    return await readFile(place, 'utf8');
  } catch {
    throw new MissingFile(place.pathname.split('/').at(-1) ?? '');
  }
};

export const readKit = async ({ collector, helper, painter }: Places): Promise<Kit> => {
  const [first, second, third] = await Promise.all([read(collector), read(helper), read(painter)]);
  return { collector: first, helper: second, painter: third };
};

export const readViewer = async ({ viewerScript, viewerStyle, viewerHashes }: Places): Promise<Viewer> => {
  const [script, style, hashes] = await Promise.all([read(viewerScript), read(viewerStyle), read(viewerHashes)]);
  return { script, style, ...(JSON.parse(hashes) as Pick<Viewer, 'scriptHash' | 'styleHash'>) };
};
