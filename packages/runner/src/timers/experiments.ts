// Tries each countdown the way a careful person would: as another visitor, after a reload, with the clock six
// hours on, and past its end. Only what was read is written down here. What it means is for the detectors.
import type { Observation, TimerReading } from '@straight-audit/core';
import type { Kept } from '../replay/book.ts';
import { pastEnd, realTimeOf, SIX_HOURS, shiftAfter, waitAfter } from './gaps.ts';
import { type Draft, nameOfTimer, readGone, readTimer } from './reading.ts';

type Condition = TimerReading['condition'];

/** A page of the journey with a countdown on it, and how many steps lead there. */
export interface TimedPage {
  readonly path: string;
  readonly played: number;
  readonly first: readonly Draft[];
}

/** A second shopper who has followed the same steps, standing at the page to be tried. */
export interface Shopper {
  /** Reads the page as it is now. Null when it can no longer be read. */
  readonly look: () => Promise<Observation | null>;
  readonly reload: () => Promise<void>;
  /** Moves this browser's clock. The server's stays. */
  readonly skip: (ms: number) => Promise<void>;
  /** Lets time go by for everyone. */
  readonly pass: (ms: number) => Promise<void>;
  readonly shift: () => number;
  readonly now: () => number;
  readonly leave: () => Promise<void>;
}
/** Null when the steps did not lead there a second time. */
export type Follow = (played: number, shiftMs: number) => Promise<Shopper | null>;

export const firstReadings = (seen: Observation): Draft[] => {
  const byName = new Map(seen.timers.toReversed().map((timer) => [nameOfTimer(timer.text), timer]));
  return [...byName.values()].map((timer) => readTimer(seen, timer, { condition: 'first-visit', shiftMs: 0 }));
};

/** Each page once. A countdown that showed up later on the same page needs the later step. */
export const timedPages = (kept: readonly Kept[]): TimedPage[] =>
  [...Map.groupBy(kept, ({ observation }) => observation.path)].flatMap(([path, looks]) => {
    const first = new Map<string, Draft>();
    let played = 0;
    for (const { observation, played: steps } of looks) {
      for (const draft of firstReadings(observation)) {
        if (first.has(draft.timer)) continue;
        first.set(draft.timer, draft);
        played = steps;
      }
    }
    return first.size === 0 ? [] : [{ path, played, first: [...first.values()] }];
  });

interface Asked {
  readonly shopper: Shopper;
  readonly page: TimedPage;
  readonly condition: Condition;
}

/** Nothing is written down when the page is another one, because then nobody looked at this countdown. */
const lookAgain = async ({ shopper, page, condition }: Asked): Promise<Draft[]> => {
  const seen = await shopper.look();
  if (seen?.path !== page.path) return [];
  const under = { condition, shiftMs: shopper.shift() };
  return page.first.map((draft) => {
    const timer = seen.timers.find(({ text }) => nameOfTimer(text) === draft.timer);
    return timer ? readTimer(seen, timer, under) : readGone(seen, draft, under);
  });
};

const isRunning = ({ remainingMs }: Draft) => remainingMs !== null && remainingMs > 0;
const longest = (drafts: readonly Draft[], of: (draft: Draft) => number | null) =>
  Math.max(0, ...drafts.map((draft) => of(draft) ?? 0));

/** Time that is still to go by since the countdown was last read. */
const stillToPass = (since: readonly Draft[], now: number) =>
  longest(since, (draft) => {
    const wait = waitAfter(draft);
    return wait === null ? null : wait - (now - realTimeOf(draft));
  });

const past = async (shopper: Shopper, page: TimedPage, running: readonly Draft[]): Promise<Draft[]> => {
  // The nearest end first. A page with two countdowns shows what it does at the first of them.
  await shopper.skip(Math.min(...running.filter(isRunning).map(pastEnd)));
  return lookAgain({ shopper, page, condition: 'past-zero' });
};

const asSecondVisitor = async (shopper: Shopper, page: TimedPage): Promise<Draft[]> => {
  const fresh = await lookAgain({ shopper, page, condition: 'fresh-profile' });
  await shopper.pass(stillToPass(fresh.filter(isRunning), shopper.now()));
  await shopper.reload();
  const again = await lookAgain({ shopper, page, condition: 'reload' });
  await shopper.skip(SIX_HOURS);
  await shopper.reload();
  const later = await lookAgain({ shopper, page, condition: 'clock-forward' });
  const ended = later.some(isRunning) ? await past(shopper, page, later) : [];
  return [...fresh, ...again, ...later, ...ended];
};

/** For a countdown that was over after six hours, so that its last second still has to be seen. */
const asThirdVisitor = async (shopper: Shopper, page: TimedPage): Promise<Draft[]> => {
  const seen = await lookAgain({ shopper, page, condition: 'past-zero' });
  return seen.some(isRunning) ? past(shopper, page, seen) : [];
};

const during = async (shopper: Shopper | null, tries: (shopper: Shopper) => Promise<Draft[]>): Promise<Draft[]> => {
  if (!shopper) return [];
  try {
    return await tries(shopper);
  } finally {
    await shopper.leave();
  }
};

export const tryPage = async (
  page: TimedPage,
  follow: Follow,
  pass: (since: readonly Draft[]) => Promise<void>,
): Promise<Draft[]> => {
  const running = page.first.filter(isRunning);
  if (running.length === 0) return [...page.first];
  await pass(running);
  const shift = Math.min(...running.map(shiftAfter));
  const second = await during(await follow(page.played, shift), (shopper) => asSecondVisitor(shopper, page));
  const hasEnd = second.some(({ condition }) => condition === 'past-zero');
  const third = hasEnd ? [] : await during(await follow(page.played, 0), (shopper) => asThirdVisitor(shopper, page));
  return [...page.first, ...second, ...third];
};

export { stillToPass };
