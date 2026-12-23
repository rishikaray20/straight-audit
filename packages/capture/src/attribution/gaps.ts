// Works out where an insertion will put things, before it happens, so that only new nodes are marked.
import {
  dataOf,
  firstChildOf,
  lastChildOf,
  nextSiblingOf,
  nodeTypeOf,
  parentNodeOf,
  previousSiblingOf,
  TEXT,
} from '../page/dom.ts';

/** The place between two neighbours where new nodes will appear. */
export interface Gap {
  readonly parent: Node;
  readonly after: Node | null;
  readonly before: Node | null;
}

export const isNode = (value: unknown): value is Node => {
  if (typeof value !== 'object' || value === null) return false;
  try {
    return nodeTypeOf(value as Node) > 0;
  } catch {
    return false;
  }
};

const FRAGMENT = 11;

/** The nodes an insertion will move: a fragment stands for its children. Text given as strings is left out. */
export const nodesIn = (values: readonly unknown[]): Node[] => {
  const nodes: Node[] = [];
  for (const value of values) {
    if (!isNode(value)) continue;
    if (nodeTypeOf(value) !== FRAGMENT) nodes.push(value);
    else for (let child = firstChildOf(value); child; child = nextSiblingOf(child)) nodes.push(child);
  }
  return nodes;
};

const atEnd = (parent: Node): Gap => ({ parent, after: lastChildOf(parent), before: null });
const atStart = (parent: Node): Gap => ({ parent, after: null, before: firstChildOf(parent) });
const beside = (node: Node, side: 'before' | 'after' | 'around'): Gap | null => {
  const parent = parentNodeOf(node);
  if (!parent) return null;
  return {
    parent,
    after: side === 'after' ? node : previousSiblingOf(node),
    before: side === 'before' ? node : nextSiblingOf(node),
  };
};

/** Anything but a string is turned into one by the browser, once. Doing it here too could be noticed. */
const placeName = (place: unknown) => (typeof place === 'string' ? place.toLowerCase() : '');

const ADJACENT: Readonly<Record<string, (node: Node) => Gap | null>> = {
  beforebegin: (node) => beside(node, 'before'),
  afterbegin: atStart,
  beforeend: atEnd,
  afterend: (node) => beside(node, 'after'),
};

/** Where each method puts things. The first argument of the "adjacent" ones names the place. */
export const GAPS: Readonly<Record<string, (self: Node, args: readonly unknown[]) => Gap | null>> = {
  appendChild: atEnd,
  append: atEnd,
  prepend: atStart,
  insertBefore: (self, [, next]) => (isNode(next) ? beside(next, 'before') : atEnd(self)),
  replaceChild: (_, [, old]) => (isNode(old) ? beside(old, 'around') : null),
  before: (self) => beside(self, 'before'),
  after: (self) => beside(self, 'after'),
  replaceWith: (self) => beside(self, 'around'),
  outerHTML: (self) => beside(self, 'around'),
  insertAdjacentHTML: (self, [place]) => ADJACENT[placeName(place)]?.(self) ?? null,
  insertAdjacentElement: (self, [place]) => ADJACENT[placeName(place)]?.(self) ?? null,
  insertAdjacentText: (self, [place]) => ADJACENT[placeName(place)]?.(self) ?? null,
};

const COMMENT = 8;

/** Nothing inside but spaces and comments, as in a placeholder that a script will fill. */
export const isHollow = (node: Node): boolean => {
  for (let child = firstChildOf(node); child; child = nextSiblingOf(child)) {
    const type = nodeTypeOf(child);
    if (type !== COMMENT && !(type === TEXT && !/\S/.test(dataOf(child as Text)))) return false;
  }
  return true;
};
