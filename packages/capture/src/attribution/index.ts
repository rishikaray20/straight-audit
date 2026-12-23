// Who put this on the page? Answered from the page's own world, or from the extension's world by asking it.
import { type Origin, origin } from '@straight-audit/core';
import { openChannel } from './channel.ts';
import { addressOf, readStack } from './stack.ts';
import { watchPage } from './watch-page.ts';

export { blockOf, hasBlocks } from './block.ts';
export { randomChannel } from './channel.ts';
export { readStack } from './stack.ts';
export { installLinkedHook } from './watch-page.ts';

/** Says who, not where: a snapshot adds the theme block, which is plain to see in the markup. */
export interface Attribution {
  /** Ask about the most exact node: a piece of text can be newer than the element it is in. */
  readonly originOf: (node: Node) => Origin;
}

type Win = Window & typeof globalThis;

const describe = (stack: string | null | undefined, page: string, own = ''): Origin => {
  if (stack === undefined) return { from: 'unknown', why: 'hook-missing' };
  if (stack === null) return { from: 'page' };
  const chain = readStack(stack, own, page);
  return chain.length > 0 ? { from: 'script', chain } : { from: 'unknown', why: 'no-stack' };
};

const fileOfThisScript = (page: string): string => {
  const [file] = readStack(new Error().stack ?? '');
  return file && file.url !== page ? file.url : '';
};

/** For the page's own world. It has to run before any script of the page. */
export const installAttribution = (win: Win): Attribution => {
  const page = addressOf(win.location.href);
  const own = fileOfThisScript(page);
  const ask = watchPage(win);
  return { originOf: (node) => describe(ask(node), page, own) };
};

/** For the extension's world. What comes back passed through the page, so it is checked against the contract. */
export const linkAttribution = (win: Win, channel: string): Attribution => {
  const page = addressOf(win.location.href);
  const ask = openChannel(win, channel);
  return {
    originOf(node) {
      try {
        return origin.parse(describe(ask(node), page));
      } catch {
        return { from: 'unknown', why: 'no-stack' };
      }
    },
  };
};
