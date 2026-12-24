// Keeps the worker running for as long as it records. The browser stops a worker that was quiet for 30
// seconds, and a shopper can read a page for longer. The next press starts it again, but a press that leads
// to another page is lost: that page is gone before the worker listens, and its message goes with it.
import type { Host } from './host.ts';

/** Any call to the browser starts the 30 seconds again. This leaves room for a slow machine. */
const PAUSE_MS = 20_000;

/** Returns what to call whenever a recording may have begun. It ends by itself with the recording. */
export const createAwake = ({ session, wait }: Pick<Host, 'session' | 'wait'>): (() => void) => {
  let isRunning = false;
  const stay = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      while (await session.read('recording')) await wait(PAUSE_MS);
    } finally {
      isRunning = false;
    }
  };
  // A recording that cannot be read is reported by whoever needs it.
  return () => {
    stay().catch(() => undefined);
  };
};
