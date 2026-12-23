// Remembers, for each node, the stack that put it on the page. Nothing here changes the page, and
// weak maps let go of a node as soon as the page does.

import { firstChildOf, isConnected, nextSiblingOf, parentNodeOf, parentOf } from '../page/dom.ts';
import type { Gap } from './gaps.ts';

/** Holds a stack that is only turned into text when somebody asks. */
export interface Trace {
  readonly stack?: unknown;
}
/** Takes the stack of the call being recorded, at most once, and only when something new appeared. */
export type TakeTrace = () => Trace;

export interface Records {
  /** Call before a node is moved or taken out, while its place still says where it came from. */
  readonly settle: (node: Node) => void;
  readonly mark: (node: Node, take: TakeTrace) => void;
  readonly markGap: (gap: Gap, take: TakeTrace) => void;
  /** Everything inside is new. `wasEmpty` means even the words directly inside belong to the script. */
  readonly markInside: (node: Node, trace: Trace, wasEmpty: boolean) => void;
  readonly traceOf: (node: Node) => Trace | null;
}

export const createRecords = (): Records => {
  const born = new WeakMap<Node, Trace>();
  const inside = new WeakMap<Node, { trace: Trace; wasEmpty: boolean }>();
  /** Came with the page and was later moved by a script. */
  const original = new WeakSet<Node>();

  const isKnown = (node: Node) => born.has(node) || original.has(node);

  const traceOf = (node: Node): Trace | null => {
    const own = born.get(node);
    if (own || original.has(node)) return own ?? null;
    const filled = inside.get(node);
    if (filled?.wasEmpty) return filled.trace;
    for (let up = parentOf(node); up; up = parentOf(up)) {
      const trace = inside.get(up)?.trace ?? born.get(up);
      if (trace) return trace;
      if (original.has(up)) return null;
    }
    return null;
  };

  const mark = (node: Node, take: TakeTrace) => {
    if (!isKnown(node)) born.set(node, take());
  };

  const settle = (node: Node) => {
    if (isKnown(node) || !isConnected(node)) return;
    const trace = traceOf(node);
    if (trace) born.set(node, trace);
    else original.add(node);
  };

  const markGap = ({ parent, after, before }: Gap, take: TakeTrace) => {
    // The node before the gap was itself moved away, so the edge of the gap is lost.
    if (after && parentNodeOf(after) !== parent) return;
    const start = after ? nextSiblingOf(after) : firstChildOf(parent);
    for (let node: Node | null = start; node && node !== before; node = nextSiblingOf(node)) mark(node, take);
  };

  return {
    settle,
    mark,
    markGap,
    markInside: (node, trace, wasEmpty) => inside.set(node, { trace, wasEmpty }),
    traceOf,
  };
};
