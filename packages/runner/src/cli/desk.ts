// What a command may use of the world around it. The entry file passes the real things, a test its own.
import type { Sha256 } from '@straight-audit/core';
import type { Browser } from 'playwright';
import type { Run } from '../audit/audit.ts';
import type { Places } from '../audit/kit.ts';

export interface Desk {
  readonly print: (text: string) => void;
  readonly places: Places;
  /** Where the practice shop would be. It is only in the repository. */
  readonly lab: URL;
  readonly version: string;
  readonly sha256: Sha256;
  readonly launch: () => Promise<Browser>;
  readonly clock: Run['clock'];
  readonly wait: Run['wait'];
  /** Ends a command that would otherwise run until it is stopped by hand. */
  readonly signal?: AbortSignal;
}
