// One visit to a shop: a fresh browser profile with an open tab, as a person who has never been there.
import type { AuditConfig } from '@straight-audit/core';
import type { Browser } from 'playwright';
import type { AtPhoneCode } from '../replay/play.ts';
import type { Patience } from '../replay/settle.ts';
import { openTab, type Tab } from '../replay/tab.ts';
import type { Clock } from '../timers/clock.ts';
import type { Kit } from './kit.ts';

/** What a run is made with. Everything that could differ from one machine or day to the next is in here. */
export interface Means {
  readonly browser: Browser;
  readonly kit: Kit;
  readonly clock: Clock;
  readonly patience: Patience;
  readonly atPhoneCode: AtPhoneCode;
  readonly wait: (ms: number) => Promise<void>;
}

export interface Visit {
  readonly tab: Tab;
  /** Moves this browser's clock ahead, and remembers by how much. */
  readonly skip: (ms: number) => Promise<void>;
  /** Lets time go by, for everyone. */
  readonly pass: (ms: number) => Promise<void>;
  /** How far this browser's clock is ahead of the time. */
  readonly shift: () => number;
  readonly close: () => Promise<void>;
}

/** An ordinary laptop in India. Nothing here pretends to be another browser than the one it is. */
const PROFILE = {
  viewport: { width: 1366, height: 768 },
  locale: 'en-IN',
  timezoneId: 'Asia/Kolkata',
  acceptDownloads: false,
  serviceWorkers: 'block',
} as const;

const ACTION_MS = 5000;

export const startVisit = async (
  { browser, kit, clock, patience }: Means,
  { hosts, guest }: AuditConfig,
  shiftMs = 0,
): Promise<Visit> => {
  const context = await browser.newContext(PROFILE);
  context.setDefaultTimeout(ACTION_MS);
  let shift = shiftMs;
  try {
    // Before the runner's own scripts, so that they read the same clock as the page.
    await clock.dress(context, shift);
    const tab = await openTab({ context, hosts, guest, scripts: [kit.collector, kit.helper], patience });
    return {
      tab,
      async skip(ms) {
        shift += ms;
        await clock.skip(context, ms);
      },
      pass: (ms) => clock.pass(ms, context),
      shift: () => shift,
      close: () => context.close(),
    };
  } catch (error) {
    await context.close();
    throw error;
  }
};
