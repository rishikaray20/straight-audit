/** A journey says the same few hundred texts again and again. More than this is a page made to fill the memory. */
const MOST_KEPT = 2000;
const LONGEST_KEPT = 300;

/** Keeps the answers of a pure function of one text. Starts afresh when full, so it never grows. */
export const remember = <T>(work: (text: string) => T): ((text: string) => T) => {
  const known = new Map<string, T>();
  return (text) => {
    if (text.length > LONGEST_KEPT) return work(text);
    const old = known.get(text);
    if (old !== undefined) return old;
    if (known.size === MOST_KEPT) known.clear();
    const fresh = work(text);
    known.set(text, fresh);
    return fresh;
  };
};
