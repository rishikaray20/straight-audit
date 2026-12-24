// Everything the side panel can show. The extension decides which; the views only draw it.
import type { JourneyStop } from '../report/journey-thread.ts';

/** A journey as far as it has come. */
interface Followed {
  readonly stops: readonly JourneyStop[];
}

export type PanelState =
  | { readonly at: 'first' }
  | { readonly at: 'ask'; readonly site: string }
  | (Followed & { readonly at: 'recording'; readonly site: string; readonly count: number })
  /** `site` is the company whose frame it is, not the shop. */
  | { readonly at: 'frame'; readonly site: string }
  | { readonly at: 'toolbar' }
  | (Followed & { readonly at: 'stop' })
  | (Followed & { readonly at: 'finishing' })
  | (Followed & { readonly at: 'finished'; readonly found: number; readonly loose: number })
  | (Followed & { readonly at: 'nothing'; readonly tested: number; readonly loose: number })
  | { readonly at: 'short' }
  | { readonly at: 'full' }
  | { readonly at: 'unsupported' }
  | { readonly at: 'error' };

export interface PanelActions {
  readonly onRecord: () => void;
  /** Both answers to `ask` and to `frame`. */
  readonly onAllow: () => void;
  readonly onNotNow: () => void;
  readonly onFinish: () => void;
  readonly onDiscard: () => void;
  readonly onGoOn: () => void;
  readonly onOpenReport: () => void;
  readonly onLibrary: () => void;
}
