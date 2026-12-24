// `lab`: opens the practice shop. It is not part of the product, so it runs as a program of its own.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { say } from '@straight-audit/core/copy';
import type { Command } from './args.ts';
import type { Desk } from './desk.ts';
import { EXIT, type Exit, WrongUse } from './exit.ts';
import { asJson, asLines } from './print.ts';

const DEFAULT_PORT = '4600';
const portOf = (text: string): string => {
  if (!/^\d{1,5}$/.test(text) || Number(text) > 65_535) throw new WrongUse(say('cli.badPort'));
  return text;
};

/** What the other program does: it starts the shop, says where it is, and goes on until it is stopped. */
const SHOP = `
  const { startLab } = await import(process.argv[1]);
  const { url, frameUrl } = await startLab(Number(process.argv[2]));
  console.log(JSON.stringify({ url, frameUrl }));
`;

export const lab = async ({ options, isJson }: Command, desk: Desk): Promise<Exit> => {
  const port = portOf(options.port ?? DEFAULT_PORT);
  if (!existsSync(desk.lab)) throw new WrongUse(say('cli.lab.missing'));
  const shop = spawn(process.execPath, ['--input-type=module', '--eval', SHOP, desk.lab.href, port], {
    stdio: ['ignore', 'pipe', 'ignore'],
    ...(desk.signal && { signal: desk.signal }),
  });
  // Being told to stop is how this command ends well, so that is no error.
  shop.on('error', () => undefined);
  const ended = new Promise((done) => shop.on('close', done));
  let isOpen = false;
  for await (const line of createInterface({ input: shop.stdout })) {
    const { url, frameUrl } = JSON.parse(line) as { url: string; frameUrl: string };
    isOpen = true;
    desk.print(isJson ? asJson({ url, frameUrl }) : asLines([say('cli.lab.open', { url })]));
  }
  await ended;
  if (!isOpen) throw new WrongUse(say('cli.lab.failed'));
  return EXIT.nothingNew;
};
