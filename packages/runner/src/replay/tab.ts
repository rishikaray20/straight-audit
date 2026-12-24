// One browser tab with one shop in it: opened, waited for, read and used, with nothing decided here.
import type { Origin, Target } from '@straight-audit/core';
import type { BrowserContext, CDPSession, Page } from 'playwright';
import type { LookInput } from '../page/api.ts';
import { ASK } from './ask.ts';
import { type Found, findControl } from './find.ts';
import type { Guest } from './guest.ts';
import { type Gate, guardHosts } from './hosts.ts';
import { type Look, measureRooms, originsIn, readRooms } from './look.ts';
import { watchNet } from './net.ts';
import { askTheBrowser } from './origins.ts';
import { type Paint, type Picture, takePicture } from './picture.ts';
import { type Aimed, activate, type Pressed } from './press.ts';
import { roomsIn } from './rooms.ts';
import { type Patience, settle } from './settle.ts';

export interface TabParts {
  readonly context: BrowserContext;
  readonly hosts: readonly string[];
  readonly guest: Guest;
  /** Capture's collector and the runner's helper, in the order they are put into a page. */
  readonly scripts: readonly string[];
  readonly patience: Patience;
}

export interface Tab {
  readonly page: Page;
  readonly open: (address: string) => Promise<void>;
  readonly reload: () => Promise<void>;
  readonly settle: () => Promise<void>;
  /** Waits for something that may still happen, and then for the page to come to rest. */
  readonly linger: () => Promise<void>;
  readonly find: (target: Target) => Promise<Found | null>;
  readonly press: (found: Found, step: Aimed) => Promise<Pressed>;
  /** Another text whenever any frame that is read has changed. */
  readonly view: () => Promise<string>;
  readonly look: (input: LookInput) => Promise<Look>;
  /** Who made each part, by the browser's own memory. */
  readonly origins: (look: Look, typed: readonly string[]) => Promise<ReadonlyMap<string, Origin>>;
  readonly picture: (paint: Paint, typed: readonly string[]) => Promise<Picture | null>;
  readonly refusedHost: () => string | null;
}

const prepare = async ({
  context,
  hosts,
  scripts,
}: TabParts): Promise<{ page: Page; session: CDPSession; gate: Gate }> => {
  for (const content of scripts) await context.addInitScript({ content });
  const page = await context.newPage();
  // A window the shop opens beside the journey is no part of it.
  context.on('page', (other) => {
    other.close().catch(() => undefined);
  });
  const session = await context.newCDPSession(page);
  return { page, session, gate: await guardHosts(page, session, hosts) };
};

const NEXT_LOOK_MS = 200;

export const openTab = async (parts: TabParts): Promise<Tab> => {
  const { hosts, guest, patience } = parts;
  const net = watchNet(parts.context);
  const { page, session, gate } = await prepare(parts);
  const witness = await askTheBrowser(page, session);
  const rooms = () => roomsIn(page, hosts);

  const find = async (target: Target): Promise<Found | null> => {
    const until = Date.now() + patience.findMs;
    let found = await findControl((await rooms()).search, target);
    while (!found && Date.now() < until) {
      await page.evaluate(ASK.nextChange, NEXT_LOOK_MS).catch(() => page.waitForLoadState('load'));
      found = await findControl((await rooms()).search, target);
    }
    return found;
  };

  const rest = () => settle({ page, net, hosts, patience });

  return {
    page,
    find,
    settle: rest,
    async linger() {
      await page.evaluate(ASK.nextChange, patience.quietMs).catch(() => undefined);
      await rest();
    },
    // A refused host makes the browser give up on the page. The gate says why.
    open: async (address) => void (await page.goto(address, { waitUntil: 'load' }).catch(() => null)),
    reload: async () => void (await page.reload({ waitUntil: 'load' }).catch(() => null)),
    press: (found, step) => activate(found, step, guest),
    async view() {
      const { read } = await rooms();
      const views = await Promise.all(read.map(({ frame }) => frame.evaluate(ASK.view).catch(() => 'gone')));
      return views.join(' ');
    },
    look: async (input) => readRooms(await rooms(), input),
    origins: (look, typed) => originsIn(look, typed, witness),
    async picture(paint, typed) {
      const seen = await rooms();
      return takePicture(page, () => measureRooms(page, seen, typed), paint);
    },
    refusedHost: gate.refused,
  };
};
