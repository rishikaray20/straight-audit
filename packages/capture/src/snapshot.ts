import type { Observation, Stage } from '@straight-audit/core';
import type { Attribution } from './attribution.ts';
import { readRows } from './rows.ts';

export interface SnapshotInput {
  readonly doc: Document;
  readonly attribution: Attribution;
  readonly seq: number;
  readonly host: Observation['host'];
  readonly visit: string;
  readonly at: string;
}

const stageOf = (path: string): Stage => {
  if (/payment|checkout/.test(path)) return 'payment';
  return /cart|bag/.test(path) ? 'cart' : 'product';
};

export const takeSnapshot = ({ doc, attribution, seq, host, visit, at }: SnapshotInput): Observation => {
  const { origin, pathname } = new URL(doc.URL);
  const id = `o${seq + 1}`;
  const stage = stageOf(pathname);
  const rows = readRows(doc, id, attribution);
  const first = rows[0];
  return {
    id,
    seq,
    at,
    host,
    visit,
    site: origin,
    path: pathname,
    title: doc.title.slice(0, 300),
    stage,
    viewport: { w: doc.documentElement.clientWidth, h: doc.documentElement.clientHeight },
    ...(stage === 'product' && first && { offer: { title: first.label, price: first.amount, inStock: true } }),
    rows,
    controls: [],
    timers: [],
    claims: [],
    dialogs: [],
    items: [],
    fields: [],
    notices: [],
    frames: [],
    actions: [],
    ran: ['rows'],
  };
};
