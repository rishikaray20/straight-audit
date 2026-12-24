// What is known about the recording that is under way. The browser may stop the worker between any two
// messages, so all of it lives in the browser's memory for this session and none of it in a variable.
import {
  bool,
  type Infer,
  integer,
  list,
  matching,
  nullable,
  object,
  observation,
  oneOf,
  record,
  text,
  timerReading,
} from '@straight-audit/core';
import { deed, digest } from '../messages/from-page.ts';

const origin = () => text(200);
const documentId = () => text(80);

export const recording = object({
  id: text(64),
  tab: integer(),
  window: integer(),
  site: origin(),
  startedAt: text(30),
  phase: oneOf('recording', 'finishing'),
  /** The sites that may be read. The shop is the first. */
  origins: list(origin(), 40),
  /** Sites the merchant said no to. The question is not asked again. */
  refused: list(origin(), 40),
  /** True after a no to a site the tab moved to. Its name cannot be learned again without another question. */
  quiet: bool(),
  ask: nullable(object({ origin: origin(), about: oneOf('site', 'frame') })),
  /** The browser wants a click on the toolbar button before the next picture. */
  needsClick: bool(),
  failed: bool(),
  atPay: bool(),
  /** How many observations have been stored, which is also the number of the next one. */
  count: integer(),
  /** The observation that still has no picture. Only the newest is worth taking. */
  wanted: nullable(integer()),
  /** What the shopper did since the last stored observation, on this page or the one before. */
  pending: list(deed),
  touched: list(text(300)),
  readings: list(timerReading),
  /** In which loads of a page each countdown was read, to tell a reload from a first look. */
  loads: list(object({ timer: text(200), path: text(400), document: documentId() })),
});
export type Recording = Infer<typeof recording>;

/** The latest look at the page and at each frame that reports for itself. */
export const view = object({
  frame: integer(),
  document: documentId(),
  origin: origin(),
  nth: integer(),
  observation,
  /** The shopper has closed a request in it since, so it shows one that may be gone. */
  isOld: bool(),
});
export type View = Infer<typeof view>;

export const views = object({
  frames: list(view, 40),
  /** The last observation that was stored, to tell whether anything has changed. */
  last: nullable(observation),
  /** Frames that were on the page from its first look on, such as a video. */
  early: list(origin()),
});
export type Views = Infer<typeof views>;
export const NO_VIEWS: Views = { frames: [], last: null, early: [] };

/** What was typed, as digests by page. The key and the digests are gone when the recording ends. */
export const hidden = object({ key: matching(/^[\da-f]{32}$/, 'a key'), digests: record(list(digest())) });
export type Hidden = Infer<typeof hidden>;

export const outcome = object({
  at: oneOf('finished', 'short', 'full'),
  /** The tab that was recorded. When the shopper goes on in it, the result has been read. */
  tab: integer(),
  /** The audit to open. Empty when nothing was kept. */
  book: text(64),
  found: integer(),
  eyes: integer(),
  tested: integer(),
  loose: integer(),
});
export type Outcome = Infer<typeof outcome>;

/** The tab whose toolbar button was pressed last. It is forgotten when that tab goes to another page. */
export const pressed = object({ tab: integer(), at: text(30) });
export type Pressed = Infer<typeof pressed>;

interface Start {
  readonly id: string;
  readonly tab: number;
  readonly window: number;
  readonly site: string;
  readonly startedAt: string;
}

export const startRecording = ({ site, ...start }: Start): Recording => ({
  ...{ ...start, site, origins: [site], refused: [], quiet: false, ask: null, phase: 'recording' },
  ...{ needsClick: false, failed: false, atPay: false, count: 0, wanted: null },
  ...{ pending: [], touched: [], readings: [], loads: [] },
});
