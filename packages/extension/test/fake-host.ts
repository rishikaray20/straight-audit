// The browser as the worker sees it, in memory. Each part can be asked afterwards what was done to it.
import { vi } from 'vitest';
import { sha256 } from '../../core/test/fixtures/sha256.ts';
import type { Measured, ToPage } from '../src/messages/to-page.ts';
import { openTables } from '../src/store/database.ts';
import { type Area, createSession } from '../src/store/session.ts';
import { createShelf } from '../src/store/shelf.ts';
import type { Host, Pages } from '../src/worker/host.ts';
import { createWorker } from '../src/worker/worker.ts';
import { createFakeDatabase, FakeKeyRange } from './fake-database.ts';

export const SHOP = 'https://shop.example.in';
export const PAY = 'https://pay.example.com';
export const SELF = { id: 'extension-id', root: 'chrome-extension://extension-id/' };
export const DESK = { id: SELF.id, url: `${SELF.root}panel.html` };
export const TAB = 7;

export const createFakeArea = (): Area & { readonly values: Map<string, unknown> } => {
  const values = new Map<string, unknown>();
  return {
    values,
    get: async (key) => (values.has(key) ? { [key]: structuredClone(values.get(key)) } : {}),
    set: async (all) => {
      for (const [key, value] of Object.entries(all)) values.set(key, structuredClone(value));
    },
    remove: async (keys) => {
      for (const key of keys) values.delete(key);
    },
  };
};

export const VIEW = { w: 1000, h: 700 };
export const measuredAs = (input: Partial<Measured> = {}): Measured => ({
  ...{ nth: 1, still: true, areas: [], frames: [], view: VIEW, scale: 1 },
  ...input,
});

export interface FakePages extends Pages {
  /** What the merchant has allowed. */
  readonly allowed: Set<string>;
  readonly followed: string[][];
  readonly sent: { readonly frame: number | undefined; readonly request: ToPage }[];
  readonly reports: string[];
  /** What each frame answers when it is measured. */
  readonly measures: Map<number, () => Measured | null>;
  shot: Awaited<ReturnType<Pages['capture']>>;
}

const createFakePages = (): FakePages => {
  const fake: FakePages = {
    allowed: new Set([SHOP]),
    ...{ followed: [], sent: [], reports: [], measures: new Map() },
    shot: new Blob(['picture']),
    may: async (site) => fake.allowed.has(site),
    follow: async (sites) => {
      fake.followed.push([...sites]);
    },
    join: vi.fn(async () => undefined),
    leave: vi.fn(async () => undefined),
    leaveAll: vi.fn(async () => undefined),
    reload: vi.fn(async () => undefined),
    capture: vi.fn(async () => fake.shot),
    openReport: async (book) => {
      fake.reports.push(book);
    },
    send: async (_, request, frame) => {
      fake.sent.push({ frame, request });
      return request.do === 'measure' ? (fake.measures.get(frame ?? 0)?.() ?? null) : null;
    },
  };
  return fake;
};

export const createFakeBrowser = () => {
  vi.stubGlobal('IDBKeyRange', FakeKeyRange);
  const area = createFakeArea();
  const database = createFakeDatabase();
  const pages = createFakePages();
  const clock = { now: Date.parse('2026-12-23T10:00:00.000Z') };
  /** The long waits that are not over yet. Calling one ends it. */
  const waits: (() => void)[] = [];
  let made = 0;
  const session = createSession(area);
  const host: Host = {
    now: () => {
      clock.now += 1000;
      return new Date(clock.now).toISOString();
    },
    random: (digits) => {
      made += 1;
      return made.toString(16).padStart(digits, '0');
    },
    session,
    shelf: createShelf(openTables(database.factory, 'test')),
    pages,
    paint: async () => ({ webp: 'AAAA', ...VIEW }),
    wait: (ms) => (ms < 1000 ? Promise.resolve() : new Promise((resolve) => waits.push(resolve))),
    sha256,
    version: '0.1.0',
  };
  /** The browser stops the worker and starts it again: nothing but the storage is left. */
  const restart = async () => {
    const worker = createWorker(host, SELF);
    await worker.wake();
    return worker;
  };
  return { area, database, pages, clock, waits, session, host, restart, worker: createWorker(host, SELF) };
};
export type FakeBrowser = ReturnType<typeof createFakeBrowser>;
