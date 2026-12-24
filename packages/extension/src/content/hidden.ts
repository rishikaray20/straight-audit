// What was typed on other pages, as digests to compare with, and the digests of what is typed on this one.

import type { TypedValues } from '@straight-audit/capture';
import { LIST_LIMIT } from '@straight-audit/core';

export interface HiddenWords {
  /** Given to capture, which hides each word that has one of these digests. */
  readonly typed: TypedValues;
  /** Takes the digests of the other pages and frames, in place of the ones before. */
  readonly learn: (others: readonly string[]) => void;
}

export const createHiddenWords = (
  { key, digests }: { readonly key: string; readonly digests: readonly string[] },
  tell: (own: string[]) => void,
): HiddenWords => {
  const known = new Set(digests);
  let others: readonly string[] = digests;
  let typed: readonly string[] = [];
  const shown = new Set<string>();
  let told = '';

  const refresh = () => {
    known.clear();
    for (const digest of [...others, ...typed, ...shown]) known.add(digest);
  };
  const learn = (source: 'typed' | 'shown', found: readonly string[]) => {
    if (source === 'typed') typed = found;
    else for (const digest of found) shown.add(digest);
    refresh();
    const own = [...new Set([...typed, ...shown])].slice(0, LIST_LIMIT);
    const news = own.join();
    if (news === told) return;
    told = news;
    tell(own);
  };
  return {
    typed: Object.assign(new Set<string>(), { carried: { key, digests: known, learn } }),
    learn(found) {
      others = found;
      refresh();
    },
  };
};
