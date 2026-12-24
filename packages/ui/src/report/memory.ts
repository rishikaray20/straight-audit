// What a reader has done with a report since it was opened. Kept beside the seal of the pack it
// belongs to, so opening another pack starts afresh.
import { signal } from '@preact/signals';
import type { VerifyResult } from '@straight-audit/core';

export type Checked = 'not-yet' | 'working' | 'cannot' | VerifyResult;

export interface Memory {
  readonly seal: string;
  /** The finding whose knot was selected. */
  readonly chosen: string | null;
  readonly checked: Checked;
  readonly tied: boolean;
}

const fresh = (seal: string): Memory => ({ seal, chosen: null, checked: 'not-yet', tied: false });
const memory = signal<Memory>(fresh(''));

export const recall = (seal: string): Memory => (memory.value.seal === seal ? memory.value : fresh(seal));
export const remember = (seal: string, change: Partial<Omit<Memory, 'seal'>>) => {
  memory.value = { ...recall(seal), ...change };
};

/** Runs the check and keeps its answer. A browser that cannot hash says so instead of passing. */
export const runCheck = async (seal: string, check: () => Promise<VerifyResult>) => {
  remember(seal, { checked: 'working' });
  try {
    remember(seal, { checked: await check() });
  } catch {
    remember(seal, { checked: 'cannot' });
  }
};
