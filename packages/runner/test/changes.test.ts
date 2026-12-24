// When does a page count as still? A window made by hand, with a clock that only moves when it is told to.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Changes, watchChanges } from '../src/page/changes.ts';

const QUIET = 400;
const LONGEST = 3000;

interface Stage {
  readonly changes: Changes;
  readonly mutate: () => void;
  readonly fire: (name: string, target?: { matches: (selector: string) => boolean }) => void;
  readonly leave: (detail: object) => void;
  readonly settleNavigation: () => void;
}

const openStage = (): Stage => {
  let mutate = () => {};
  const navigation = new EventTarget();
  const win = Object.assign(new EventTarget(), {
    ...{
      document: {},
      navigation,
      performance,
      setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
    },
    MutationObserver: class {
      constructor(change: () => void) {
        mutate = change;
      }
      observe() {}
    },
  });
  const changes = watchChanges(win as unknown as Window & typeof globalThis);
  return {
    changes,
    mutate: () => mutate(),
    fire: (name, target) =>
      void win.dispatchEvent(
        target ? Object.defineProperty(new Event(name), 'target', { value: target }) : new Event(name),
      ),
    leave: (detail) => void navigation.dispatchEvent(Object.assign(new Event('navigate'), detail)),
    settleNavigation: () => void navigation.dispatchEvent(new Event('navigatesuccess')),
  };
};

/** How many milliseconds pass until the page counts as still. */
const stillAfter = async ({ changes }: Stage, during: (at: number) => void = () => {}): Promise<number> => {
  let done = false;
  changes.still(QUIET, LONGEST).then(
    () => {
      done = true;
    },
    () => undefined,
  );
  for (let at = 0; ; at += 10) {
    await vi.advanceTimersByTimeAsync(0);
    if (done) return at;
    during(at);
    await vi.advanceTimersByTimeAsync(10);
  }
};

let stage: Stage;
beforeEach(() => {
  vi.useFakeTimers();
  stage = openStage();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('waiting for a page', () => {
  test('that has not moved for long enough ends at once', async () => {
    vi.advanceTimersByTime(QUIET);
    expect(await stillAfter(stage)).toBe(0);
  });
  test('counts from the last change, not from the question', async () => {
    vi.advanceTimersByTime(1000);
    stage.mutate();
    vi.advanceTimersByTime(300);
    expect(await stillAfter(stage)).toBe(100);
  });
  test('starts again with every change', async () => {
    vi.advanceTimersByTime(1000);
    expect(await stillAfter(stage, (at) => at === 0 && stage.mutate())).toBe(0);
    stage.mutate();
    expect(await stillAfter(stage, (at) => at === 200 && stage.mutate())).toBe(600);
  });
  test('that never comes to rest ends all the same', async () => {
    expect(await stillAfter(stage, () => stage.mutate())).toBe(LONGEST);
  });
  test('gives a press the time to start its work', async () => {
    vi.advanceTimersByTime(1000);
    stage.fire('click');
    expect(await stillAfter(stage)).toBe(50);
  });
  test('that is about to leave goes on until it has left', async () => {
    vi.advanceTimersByTime(1000);
    stage.leave({ destination: { sameDocument: false }, downloadRequest: null });
    expect(await stillAfter(stage)).toBe(LONGEST);
  });
  test('that has changed its mind about leaving does not', async () => {
    vi.advanceTimersByTime(1000);
    stage.leave({ destination: { sameDocument: false } });
    stage.settleNavigation();
    expect(await stillAfter(stage)).toBe(QUIET);
  });
  test('is not kept waiting by a download or a step within the page', async () => {
    vi.advanceTimersByTime(1000);
    stage.leave({ destination: { sameDocument: false }, downloadRequest: 'bill.pdf' });
    stage.leave({ destination: { sameDocument: true } });
    expect(await stillAfter(stage)).toBe(0);
  });
});

test('the next change wakes whoever waits for it, and time does so too', async () => {
  const woken: string[] = [];
  const wait = (name: string, longest: number) => stage.changes.nextChange(longest).then(() => woken.push(name));
  const all = [wait('change', 5000), wait('time', 100)];
  await vi.advanceTimersByTimeAsync(100);
  expect(woken).toEqual(['time']);
  stage.mutate();
  await Promise.all(all);
  expect(woken).toEqual(['time', 'change']);
});

test('the view has another name after every change and only then', () => {
  const before = stage.changes.view();
  expect(stage.changes.view()).toBe(before);
  stage.mutate();
  expect(stage.changes.view()).not.toBe(before);
});

test('a picked size gives the view another name, and typed words do not', () => {
  const before = stage.changes.view();
  stage.fire('change', { matches: () => false });
  expect(stage.changes.view()).toBe(before);
  stage.fire('change', { matches: (selector) => selector.includes('select') });
  expect(stage.changes.view()).not.toBe(before);
});
