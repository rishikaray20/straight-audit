// Every use of time goes through here, so that a run can be repeated to the byte and a day can be made to pass.
import type { BrowserContext } from 'playwright';

export interface Clock {
  /** The time things are written down with. */
  readonly now: () => number;
  /** Sets the clock of a browser that has not opened a page yet, `shiftMs` ahead of the time. */
  readonly dress: (context: BrowserContext, shiftMs: number) => Promise<void>;
  /** Lets the browser's own clock jump ahead, and nothing else. */
  readonly skip: (context: BrowserContext, ms: number) => Promise<void>;
  /** Lets at least this much time go by, for the shop's server and for the browser that is open. */
  readonly pass: (ms: number, open: BrowserContext | null) => Promise<void>;
}

/** Nobody can move the clock of a real shop's server, so time there only passes by waiting. */
export const REAL_CLOCK: Clock = {
  now: Date.now,
  dress: async (context, shiftMs) => {
    if (shiftMs !== 0) await context.clock.install({ time: Date.now() + shiftMs });
  },
  skip: (context, ms) => context.clock.fastForward(ms),
  pass: (ms) => new Promise((done) => setTimeout(done, ms)),
};

export const stamp = (time: number): string => new Date(time).toISOString();
