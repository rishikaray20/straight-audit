// Asks the browser who created each recorded element. It has kept the stack of every node a script made, and
// a page cannot change that. Where it has no answer, the answer of capture's own hook stands.
import type { Observation, Origin } from '@straight-audit/core';
import type { CDPSession, Page } from 'playwright';
import type { Place } from '../page/api.ts';
import { originFrom, type StackTrace } from './stacks.ts';

interface Node {
  readonly nodeId: number;
  readonly backendNodeId: number;
  readonly nodeType: number;
  readonly children?: Node[];
  readonly shadowRoots?: Node[];
  readonly contentDocument?: Node;
}

/** A part of an observation and where its element stands, seen from the outermost document. */
export interface Asked {
  readonly id: string;
  /** One place for each document on the way: the frames around it first, then the element itself. */
  readonly way: readonly Place[];
  /** The address of the document it is in. */
  readonly page: string;
}

const ASYNC_DEPTH = 8;
const ELEMENT = 1;
const SHADOW = -1;
const elementsOf = ({ children = [] }: Node) => children.filter(({ nodeType }) => nodeType === ELEMENT);

/** Follows a place down the tree and gives every node on the way, the nearest first. */
const pathTo = (document: Node, place: Place): Node[] => {
  const path: Node[] = [];
  let at: Node | undefined = document;
  for (const step of place) {
    at = step === SHADOW ? at?.shadowRoots?.[0] : at && elementsOf(at)[step];
    if (!at) return [];
    path.unshift(at);
  }
  return path;
};

export const nodesOn = (root: Node, way: readonly Place[]): Node[] => {
  let document: Node | undefined = root;
  let path: Node[] = [];
  for (const [index, place] of way.entries()) {
    if (index > 0) document = path[0]?.contentDocument;
    if (!document) return [];
    path = pathTo(document, place);
  }
  return path;
};

/** The same call has the same answer for as long as the page lives, so each node is asked about once. */
type Known = Map<number, StackTrace | null>;

const askAbout = async (session: CDPSession, known: Known, nodes: readonly Node[]) => {
  const fresh = new Map(
    nodes.filter(({ backendNodeId }) => !known.has(backendNodeId)).map((node) => [node.backendNodeId, node]),
  );
  await Promise.all(
    [...fresh.values()].map(async ({ nodeId, backendNodeId }) => {
      const { creation } = await session.send('DOM.getNodeStackTraces', { nodeId });
      known.set(backendNodeId, creation ?? null);
    }),
  );
};

export interface Witness {
  /** Who made each element, for those a script made. */
  readonly ask: (parts: readonly Asked[]) => Promise<ReadonlyMap<string, Origin>>;
}

const answer = (known: Known, nodes: readonly Node[], page: string): Origin | null => {
  for (const { backendNodeId } of nodes) {
    const trace = known.get(backendNodeId);
    const origin = trace ? originFrom(trace, page) : null;
    if (origin) return origin;
  }
  return null;
};

/** Has to run before the page is opened, because only nodes made from then on have a stack. */
export const askTheBrowser = async (page: Page, session: CDPSession): Promise<Witness> => {
  const known: Known = new Map();
  await session.send('DOM.enable');
  await session.send('DOM.setNodeStackTracesEnabled', { enable: true });
  // Only the debugger keeps the stack of whatever put work off to a promise or a timer. It never pauses here.
  await session.send('Debugger.enable');
  await session.send('Debugger.setSkipAllPauses', { skip: true });
  await session.send('Debugger.setAsyncCallStackDepth', { maxDepth: ASYNC_DEPTH });
  // Another page may be drawn by another process, which counts its nodes from the start.
  page.on('framenavigated', () => known.clear());
  return {
    async ask(parts) {
      if (parts.length === 0) return new Map();
      const { root } = await session.send('DOM.getDocument', { depth: -1, pierce: true });
      const paths = parts.map((part) => ({ part, nodes: nodesOn(root, part.way) }));
      await askAbout(
        session,
        known,
        paths.flatMap(({ nodes }) => nodes.filter(({ nodeType }) => nodeType === ELEMENT)),
      );
      return new Map(
        paths.flatMap(({ part, nodes }) => {
          const origin = answer(known, nodes, part.page);
          return origin ? [[part.id, origin] as const] : [];
        }),
      );
    },
  };
};

type Part = { readonly id: string; readonly origin: Origin };
type Origins = ReadonlyMap<string, Origin>;

/** The theme block is plain to see in the markup, and only capture looks for it. */
const withBlock = (origin: Origin, { block }: { block?: string }): Origin =>
  origin.from === 'unknown' || block === undefined ? origin : { ...origin, block };

const LISTS = ['rows', 'controls', 'timers', 'claims', 'dialogs', 'items', 'fields', 'notices'] as const;

export const partsOf = (seen: Observation): Part[] => LISTS.flatMap((list) => seen[list] as readonly Part[]);

export const withOrigins = (seen: Observation, origins: Origins): Observation => {
  const told = <T extends Part>(parts: readonly T[]): T[] =>
    parts.map((part) => {
      const origin = origins.get(part.id);
      return origin ? { ...part, origin: withBlock(origin, part.origin.from === 'unknown' ? {} : part.origin) } : part;
    });
  return {
    ...seen,
    rows: told(seen.rows),
    controls: told(seen.controls),
    timers: told(seen.timers),
    claims: told(seen.claims),
    dialogs: told(seen.dialogs),
    items: told(seen.items),
    fields: told(seen.fields),
    notices: told(seen.notices),
  };
};
