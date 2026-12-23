// Waits for a page to come to rest. The observer is connected only while waiting, so a page that nobody
// touches costs nothing.

const QUIET_MS = 400;
const LONGEST_MS = 3000;

export interface Waiter {
  /** Something happened: look once the page is quiet, and again if more changes follow within the limit. */
  readonly wait: () => void;
  readonly stop: () => void;
}

export const createWaiter = (win: Window, documents: () => Document[], look: () => void): Waiter => {
  const now = () => win.performance.now();
  let until = 0;
  let timer = 0;
  let changed = false;

  const observer = new MutationObserver(() => {
    changed = true;
    lookIn(QUIET_MS);
  });
  const lookIn = (delay: number) => {
    win.clearTimeout(timer);
    timer = win.setTimeout(rest, Math.max(0, Math.min(delay, until - now())));
  };
  /** An answer from a server often comes after the first quiet moment, so it listens until time is up. */
  const rest = () => {
    if (changed) {
      changed = false;
      look();
    }
    if (now() < until) lookIn(LONGEST_MS);
    else observer.disconnect();
  };

  return {
    wait() {
      until = now() + LONGEST_MS;
      changed = true;
      const wanted = { subtree: true, childList: true, characterData: true, attributes: true };
      for (const doc of documents()) observer.observe(doc, wanted);
      lookIn(QUIET_MS);
    },
    stop() {
      win.clearTimeout(timer);
      observer.disconnect();
    },
  };
};
