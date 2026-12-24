// Knows when a page last changed, so that the runner waits for what happens and not for a fixed time.
type Win = Window & typeof globalThis;

/** Long enough for a handler to start its work. What comes later is seen in the look before the next press. */
const AFTER_PRESS_MS = 50;
/** A page that said it would leave is waited for, but not for ever. */
const LEAVING_MS = 10_000;
const PICKED = 'select, input[type=radio], input[type=checkbox]';

interface Leaving extends Event {
  readonly destination?: { readonly sameDocument: boolean };
  readonly downloadRequest?: string | null;
}

export interface Changes {
  readonly still: (quiet: number, longest: number) => Promise<void>;
  readonly nextChange: (longest: number) => Promise<void>;
  readonly view: () => string;
}

/** Leaving is told to the page at the press itself, which is sooner than any request can be seen from outside. */
const watchLeaving = (win: Win, tell: (isLeaving: boolean) => void) => {
  const { navigation } = win as unknown as { navigation?: EventTarget };
  navigation?.addEventListener('navigate', (event) => {
    const { destination, downloadRequest } = event as Leaving;
    if (destination?.sameDocument === false && (downloadRequest ?? null) === null) tell(true);
  });
  for (const name of ['navigatesuccess', 'navigateerror']) navigation?.addEventListener(name, () => tell(false));
};

/** Picking a size changes no markup, yet the page now sells another thing. */
const watchPicks = (win: Win, tell: () => void) => {
  const picked = ({ target }: Event) => (target as Partial<Element> | null)?.matches?.(PICKED) && tell();
  win.addEventListener('change', picked, { capture: true, passive: true });
};

export const watchChanges = (win: Win): Changes => {
  // Taken before the page can put others in their place.
  const later = win.setTimeout.bind(win);
  const now = win.performance.now.bind(win.performance);
  const born = `${Math.round(win.performance.timeOrigin + now())}`;
  const waiting = new Set<() => void>();
  let count = 0;
  let changedAt = now();
  let busyUntil = 0;

  const change = () => {
    count += 1;
    changedAt = now();
    for (const wake of waiting) wake();
    waiting.clear();
  };
  new win.MutationObserver(change).observe(win.document, {
    ...{ subtree: true, childList: true, characterData: true, attributes: true },
  });
  const quietly = { capture: true, passive: true };
  win.addEventListener('load', change, quietly);
  watchPicks(win, change);
  const act = () => {
    busyUntil = Math.max(busyUntil, now() + AFTER_PRESS_MS);
  };
  for (const name of ['click', 'keyup', 'input', 'change']) win.addEventListener(name, act, quietly);
  watchLeaving(win, (isLeaving) => {
    busyUntil = isLeaving ? now() + LEAVING_MS : 0;
    change();
  });

  return {
    view: () => `${born}.${count}`,
    still: (quiet, longest) =>
      new Promise((done) => {
        const until = now() + longest;
        const check = () => {
          const wait = Math.min(Math.max(changedAt + quiet, busyUntil), until) - now();
          if (wait <= 0) done();
          else later(check, wait);
        };
        check();
      }),
    nextChange: (longest) =>
      new Promise((done) => {
        waiting.add(done);
        later(done, longest);
      }),
  };
};
