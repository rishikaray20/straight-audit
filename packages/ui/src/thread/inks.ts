// The cord's colours come from the page's own tokens, so a thread on cloth and one on paper differ
// only in their style sheet.
import type { Ink } from './ply.ts';

export type Inks = Readonly<Record<Ink, string>>;

const TOKENS: Readonly<Record<Ink, string>> = {
  shadow: '--cord-shadow',
  outline: '--cord-outline',
  edge: '--thread-edge',
  thread: '--thread',
  twist: '--thread-twist',
};

export const readInks = (element: Element): Inks => {
  const style = getComputedStyle(element);
  const read = (ink: Ink) => style.getPropertyValue(TOKENS[ink]).trim() || 'currentcolor';
  return {
    shadow: read('shadow'),
    outline: read('outline'),
    edge: read('edge'),
    thread: read('thread'),
    twist: read('twist'),
  };
};
