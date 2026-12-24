// Waits until a page has come to rest: loaded, no answer outstanding, and nothing changing in it.
import type { Page } from 'playwright';
import { ASK } from './ask.ts';
import { mayStay } from './hosts.ts';
import type { Net } from './net.ts';

export interface Patience {
  /** A page counts as still when nothing has changed for this long. */
  readonly quietMs: number;
  /** A page that never stops moving is read anyway after this long. */
  readonly longestMs: number;
  /** How long an answer of the shop's server may take. */
  readonly answerMs: number;
  /** How long a control may take to appear. */
  readonly findMs: number;
}
export const PATIENCE: Patience = { quietMs: 400, longestMs: 3000, answerMs: 10_000, findMs: 8000 };

export interface Restless {
  readonly page: Page;
  readonly net: Net;
  readonly hosts: readonly string[];
  readonly patience: Patience;
}

/** False when a page left while it was watched, so the one that came has to be watched as well. */
const isStill = async ({ page, hosts, patience }: Restless, longestMs: number): Promise<boolean> => {
  await page.waitForLoadState('load').catch(() => undefined);
  const watched = page
    .frames()
    // An advertisement that never stops moving is not part of the shop.
    .filter((frame) => frame === page.mainFrame() || mayStay(hosts, frame.url()))
    .map((frame) =>
      frame.evaluate(ASK.still, { quietMs: patience.quietMs, longestMs }).then(
        () => true,
        () => false,
      ),
    );
  return (await Promise.all(watched)).every(Boolean);
};

export const settle = async (parts: Restless): Promise<void> => {
  const { net, patience } = parts;
  const until = Date.now() + patience.longestMs;
  for (let left = patience.longestMs; left > 0; left = until - Date.now()) {
    if ((await isStill(parts, left)) && net.isQuiet()) return;
    await net.quiet(patience.answerMs);
  }
};
