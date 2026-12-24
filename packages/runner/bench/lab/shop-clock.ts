// The time in a lab shop. Its server asks this clock, so here, and only here, minutes and days can be made to
// pass for the server and the browser together.
import type { Clock } from '../../src/timers/clock.ts';

const FIVE_MINUTES = 5 * 60 * 1000;

export const createShopClock = (): Clock => {
  let ahead = 0;
  const now = () => Date.now() + ahead;
  return {
    now,
    dress: async (context, shiftMs) => {
      if (ahead + shiftMs !== 0) await context.clock.install({ time: now() + shiftMs });
    },
    skip: (context, ms) => context.clock.fastForward(ms),
    async pass(ms, open) {
      const passed = Math.max(ms, FIVE_MINUTES);
      ahead += passed;
      if (open) await open.clock.fastForward(passed);
    },
  };
};
