// Opens a page of its own for a test: a frame with real layout, whose own scripts run and whose hook is
// installed before the first of them, as it is in the products.
import { type Observation, observation } from '@straight-audit/core';
import { vi } from 'vitest';
import { type Attribution, installAttribution, type SnapshotInput, takeSnapshot } from '../src/index.ts';

export type Win = Window & typeof globalThis;

export interface OpenPage {
  readonly win: Win;
  readonly doc: Document;
  readonly attribution: Attribution;
  /** Takes a snapshot and holds it to the contract. */
  readonly look: (extras?: Partial<SnapshotInput>) => Observation;
}

export interface PageOptions {
  readonly path?: string;
  readonly width?: number;
  /** Runs before the page is written, like a script of the browser. */
  readonly before?: (win: Win) => void;
}

const ORDER = { seq: 0, host: 'demo', visit: 'v1', at: '2026-12-23T10:00:00.000Z' } as const;

export const openPage = (html: string, { path = '/', width = 1000, before }: PageOptions = {}): OpenPage => {
  for (const old of document.querySelectorAll('iframe.test-page')) old.remove();
  const frame = document.createElement('iframe');
  frame.className = 'test-page';
  frame.style.cssText = `border:0;width:${width}px;height:700px;display:block`;
  document.body.append(frame);
  const win = frame.contentWindow as Win;
  const doc = win.document;
  // The words of the page are written by the browser's own method, so they count as the server's.
  const write = doc.write.bind(doc);
  before?.(win);
  const attribution = installAttribution(win);
  doc.open();
  win.history.replaceState(null, '', path);
  write(`<!doctype html><html lang="en-IN"><meta charset="utf-8">${html}`);
  doc.close();
  return {
    win,
    doc,
    attribution,
    look: (extras = {}) => observation.parse(takeSnapshot({ ...ORDER, doc, attribution, ...extras })),
  };
};

/** A frame inside a page takes a moment to arrive, also when its page is written in its own markup. */
export const framesReady = ({ doc }: OpenPage): Promise<unknown> =>
  Promise.all(
    [...doc.querySelectorAll('iframe')].map((frame) =>
      vi.waitFor(() => {
        if (!frame.contentDocument?.body?.firstChild) throw new Error('The frame is not here yet.');
      }),
    ),
  );

/** One look at a page that needs nothing else. */
export const read = (html: string, options?: PageOptions): Observation => openPage(html, options).look();

/** A script that seems to come from a file of the shop. */
export const script = (name: string, code: string): string =>
  `<script>${code}\n//# sourceURL=https://shop.example.in/assets/${name}</script>`;

/** Rows as a person would write them down: "Delivery 49", "Discount -100", "MRP 1999 struck". */
export const rowsOf = ({ rows }: Observation): string[] =>
  rows.map(({ label, amount, minus, struck, free }) =>
    [label, `${minus ? '-' : ''}${amount / 100}`, struck && 'struck', free && 'free'].filter(Boolean).join(' '),
  );
