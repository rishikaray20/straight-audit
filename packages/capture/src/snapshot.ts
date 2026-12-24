// One look at a page, written down as facts. The page is walked once, private text is masked before any
// collector sees it, and a collector that fails is left out of `ran` instead of being passed over in silence.
import type { CollectorId, Observation, Offer, Origin, ShopperAction, Stage } from '@straight-audit/core';
import { type Attribution, blockOf, hasBlocks } from './attribution/index.ts';
import { type ReadControl, readControls } from './collect/controls.ts';
import { findDialogs, readDialogs } from './collect/dialogs.ts';
import { createFacts, type Facts } from './collect/facts.ts';
import { readFields } from './collect/fields.ts';
import { readFrames } from './collect/frames.ts';
import { readItems } from './collect/items.ts';
import { findMainPrice, readOffer } from './collect/product.ts';
import type { Reading } from './collect/reading.ts';
import { readRows } from './collect/rows.ts';
import { readClaims, readNotices } from './collect/sentences.ts';
import { stageOf } from './collect/stage.ts';
import { findTimers, hasUnreadClock, readTimers } from './collect/timers.ts';
import { type Line, readLines } from './page/lines.ts';
import { createLook } from './page/look.ts';
import { clean, cut } from './page/text.ts';
import { type Page, type Run, type ShadowOf, walkPage } from './page/walk.ts';
import { createPrivacy, maskRuns, type Privacy } from './privacy/mask.ts';
import type { TypedValues } from './privacy/needles.ts';

type Win = Window & typeof globalThis;

export interface SnapshotInput {
  readonly doc: Document;
  readonly attribution: Attribution;
  readonly seq: number;
  readonly host: Observation['host'];
  readonly visit: string;
  readonly at: string;
  /** What the shopper did since the last observation. */
  readonly actions?: readonly ShopperAction[];
  /** What the shopper typed, so that it can be hidden wherever the page repeats it. It is not stored. */
  readonly typed?: TypedValues;
  /** The words of the controls the shopper has changed during this journey. */
  readonly touched?: ReadonlySet<string>;
  /** A frame has its own scripts, so its elements are asked about there. */
  readonly attributionIn?: (win: Win) => Attribution | undefined;
  /** Lets the host look into the closed parts of a page. Without it they are noted as not read. */
  readonly shadowOf?: ShadowOf;
  /** Given each recorded thing with its id, so that the host can find it on the page. */
  readonly keep?: (id: string, element: Element) => void;
}

const NONE: ReadonlySet<string> = new Set();

const originsFor = ({ doc, attribution, attributionIn }: SnapshotInput, scrub: Privacy['scrubAddress']) => {
  const asked = (scene: Run['scene']): Attribution | undefined => {
    if (scene.doc === doc) return attribution;
    const win = scene.doc.defaultView as Win | null;
    return win ? attributionIn?.(win) : undefined;
  };
  const marked = hasBlocks(doc);
  const originOf: Reading['originOf'] = (node, { scene }) => {
    const origin: Origin = asked(scene)?.originOf(node) ?? { from: 'unknown', why: 'hook-missing' };
    const block = marked && origin.from !== 'unknown' ? blockOf(node) : undefined;
    const where = block === undefined ? {} : { block };
    if (origin.from !== 'script') return { ...origin, ...where };
    // The page's own address can hold something typed, and an inline script is named after it.
    const chain = origin.chain.map((script) => ({ ...script, url: scrub(script.url), name: scrub(script.name) }));
    return { ...origin, chain, ...where };
  };
  return originOf;
};

/** A single-page shop can keep its route after the hash. Everything else after the path can carry tokens. */
const pathOf = (doc: Document): { site: string; path: string } => {
  const { origin, pathname, hash, protocol } = new URL(doc.URL);
  const route = /^#!?(\/[^?]*)/.exec(hash)?.[1];
  return { site: origin === 'null' ? protocol : origin, path: route ? `${pathname}#${route}` : pathname };
};

type Parts = Pick<
  Observation,
  'rows' | 'controls' | 'timers' | 'claims' | 'dialogs' | 'items' | 'fields' | 'notices' | 'frames'
>;

/** Runs each collector on its own, so that one surprise on a page does not lose the rest. */
const createRunner = () => {
  const ran: CollectorId[] = [];
  const collect = <T>(id: CollectorId, work: () => T[]): T[] => {
    try {
      const found = work();
      ran.push(id);
      return found;
    } catch {
      return [];
    }
  };
  return { ran, collect };
};

const attempt = <T>(work: () => T, otherwise: T): T => {
  try {
    return work();
  } catch {
    return otherwise;
  }
};

interface Collected extends Parts {
  readonly stage: Stage;
  readonly offer: Offer | undefined;
  readonly ran: CollectorId[];
}

const collectAll = (facts: Facts, input: SnapshotInput, path: string, title: string): Collected => {
  const { reading } = facts;
  const { ran, collect } = createRunner();
  const fields = collect('fields', () => readFields(facts)).map(({ field }) => field);
  const stage = attempt(() => stageOf(facts, fields, path), 'other');
  const main = stage === 'product' ? attempt(() => findMainPrice(facts), null) : null;
  const rows = collect('rows', () => readRows(facts, main));
  let read: ReadControl[] = [];
  const controls = collect('controls', () => {
    const dialogIds = new Map(findDialogs(facts).map(({ overlay, id }) => [overlay.element, id]));
    read = readControls(facts, { touched: input.touched ?? NONE, dialogIds });
    return read.map(({ control }) => control);
  });
  const dialogs = collect('dialogs', () => readDialogs(facts, findDialogs(facts), read));
  const inTimers = new Set<Line>();
  let isClockUnread = false;
  const timers = collect('timers', () => {
    const found = findTimers(reading);
    isClockUnread = hasUnreadClock(reading, found);
    for (const line of found.flatMap(({ lines }) => lines)) inTimers.add(line);
    return readTimers(reading, found);
  });
  return {
    stage,
    offer: attempt(() => readOffer(facts, main, title), undefined),
    rows,
    controls,
    dialogs,
    fields,
    timers,
    claims: collect('claims', () => readClaims(reading, (line) => inTimers.has(line))),
    items: collect('items', () => readItems(facts)),
    notices: collect('notices', () => readNotices(reading)),
    frames: collect('frames', () => readFrames(reading)),
    // What was seen and not understood was not read. Saying so leaves a loose end instead of a silent pass.
    ran: ran.filter((id) => id !== 'timers' || !isClockUnread),
  };
};

export const takeSnapshot = (input: SnapshotInput): Observation => {
  const { doc, seq, host, visit, at, actions = [], typed = NONE, keep = () => undefined } = input;
  const page: Page = walkPage(doc, input.shadowOf);
  const privacy = createPrivacy(page, typed);
  maskRuns(page, privacy);
  const id = `o${seq + 1}`;
  const look = createLook(doc);
  const { scrub, scrubAddress } = privacy;
  const originOf = originsFor(input, scrubAddress);
  const facts = createFacts({ id, page, lines: readLines(page.runs), look, scrub, originOf, keep });
  const { site, path } = pathOf(doc);
  const title = cut(clean(scrub(doc.title)), 300);
  const { offer, stage, ran, ...parts } = collectAll(facts, input, path, title);
  return {
    id,
    seq,
    at,
    host,
    visit,
    site: cut(site, 200),
    path: cut(scrubAddress(path), 400),
    title,
    stage,
    viewport: look.view,
    ...(offer && { offer }),
    ...parts,
    actions: actions.slice(0, 400),
    ran,
  };
};
