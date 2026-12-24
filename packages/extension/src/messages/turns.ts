// Messages arrive side by side, but each one reads the recording and writes it back. They take turns.

export type Turns = <T>(work: () => Promise<T>) => Promise<T>;

/** One failed turn does not stop the ones after it. */
export const createTurns = (): Turns => {
  let last: Promise<unknown> = Promise.resolve();
  return (work) => {
    const mine = last.then(work, work);
    last = mine.catch(() => undefined);
    return mine;
  };
};
