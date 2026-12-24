// The bundle the runner and the demo put in a page, before any script of the page. It keeps one hook,
// takes snapshots on request, and can follow a shopper.
import type { Observation, Rect } from '@straight-audit/core';
import { type Attribution, installAttribution } from './attribution/index.ts';
import type { ShadowOf } from './page/walk.ts';
import { privateAreas } from './privacy/areas.ts';
import { type SnapshotInput, takeSnapshot } from './snapshot.ts';
import { type Watcher, type WatchOptions, watch } from './watch/watch.ts';

/** Sent from outside the page, so sets arrive as lists. */
interface PageInput extends Pick<SnapshotInput, 'seq' | 'host' | 'visit' | 'at' | 'actions'> {
  readonly typed?: readonly string[];
  readonly touched?: readonly string[];
}

interface StraightAudit {
  /** Its shape is relied on by the runner and the site. */
  readonly snapshot: (input: PageInput) => Observation;
  /** The live element of the latest snapshot, by the id it has there, such as "o3.r2". */
  readonly elementOf: (id: string) => Element | null;
  /** A host that noted the closed parts of the page as they were made can say how to look into them. */
  readonly privateAreas: (typed?: readonly string[], shadowOf?: ShadowOf) => Rect[];
  /** Starts following the shopper. A second call ends the first. */
  readonly watch: (options: Omit<WatchOptions, 'win' | 'attribution' | 'attributionIn'>) => Watcher;
  readonly attribution: Attribution;
}

declare global {
  var straightAudit: StraightAudit;
}

type Win = Window & typeof globalThis;

const attributionIn = (win: Win): Attribution | undefined => win.straightAudit?.attribution;

const createPage = (win: Win): StraightAudit => {
  const attribution = installAttribution(win);
  let watcher: Watcher | undefined;
  let elementOf: StraightAudit['elementOf'] = () => null;

  return {
    attribution,
    snapshot({ typed, touched, ...input }) {
      const found = new Map<string, Element>();
      const seen = takeSnapshot({
        ...{ ...input, doc: win.document, attribution, attributionIn },
        typed: new Set(typed),
        touched: new Set(touched),
        keep: (id, element) => found.set(id, element),
      });
      elementOf = (id) => found.get(id) ?? null;
      return seen;
    },
    elementOf: (id) => elementOf(id),
    // A watcher knows what was typed since the page was loaded, also in fields that are gone.
    privateAreas: (typed, shadowOf) => watcher?.privateAreas() ?? privateAreas(win.document, new Set(typed), shadowOf),
    watch(options) {
      watcher?.stop();
      watcher = watch({ ...options, win, attribution, attributionIn });
      ({ elementOf } = watcher);
      return watcher;
    },
  };
};

// Put in twice, by a runner and by a page that has the demo, it must not wrap everything twice.
globalThis.straightAudit ??= createPage(window);
