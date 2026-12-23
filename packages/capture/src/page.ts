// The bundle the runner puts in a page. It keeps one attribution hook and takes snapshots on request.
import { installAttribution } from './attribution.ts';
import { type SnapshotInput, takeSnapshot } from './snapshot.ts';

declare global {
  var straightAudit: {
    snapshot: (input: Omit<SnapshotInput, 'doc' | 'attribution'>) => ReturnType<typeof takeSnapshot>;
  };
}

const attribution = installAttribution(window);
globalThis.straightAudit = { snapshot: (input) => takeSnapshot({ ...input, doc: document, attribution }) };
