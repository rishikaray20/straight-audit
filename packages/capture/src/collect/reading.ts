// What every collector is given: the one walk, the geometry, and where to ask for a script's name.
import type { Origin } from '@straight-audit/core';
import type { Line } from '../page/lines.ts';
import type { Look } from '../page/look.ts';
import type { Page, Run, Spot } from '../page/walk.ts';

export interface Reading {
  /** The observation being made, such as "o3". */
  readonly id: string;
  readonly page: Page;
  readonly lines: readonly Line[];
  readonly look: Look;
  readonly scrub: (text: string) => string;
  readonly originOf: (node: Node, spot: { readonly scene: Run['scene'] }) => Origin;
  /** Lets the host find the live element again by its id. */
  readonly keep: (id: string, element: Element) => void;
}

export const isRunSeen = ({ look }: Reading, run: Run): boolean => {
  run.seen ??= look.isSeen(run.parent, run.scene);
  return run.seen;
};
export const isSpotSeen = ({ look }: Reading, { element, scene }: Spot): boolean => look.isSeen(element, scene);
