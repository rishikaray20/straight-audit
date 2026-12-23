// Wraps the ways a script can put something on the page. Each wrapper calls the browser's own method with
// the same arguments and gives back what it gives back, so the page cannot tell the difference by using it.
import { firstChildOf, isConnected, nextSiblingOf, nodeTypeOf, TEXT } from '../page/dom.ts';
import { GAPS, isHollow, isNode, nodesIn } from './gaps.ts';
import type { Records, TakeTrace, Trace } from './records.ts';

type Win = Window & typeof globalThis;
type Callable = (...args: unknown[]) => unknown;

/** One call of a wrapped method. `run` does what the page asked for. */
interface Call {
  readonly name: string;
  readonly self: Node;
  readonly args: readonly unknown[];
  readonly run: () => unknown;
  readonly take: TakeTrace;
}
type Handler = (records: Records, call: Call) => unknown;

const childrenOf = (node: Node): Node[] => {
  const children: Node[] = [];
  for (let child = firstChildOf(node); child; child = nextSiblingOf(child)) children.push(child);
  return children;
};

/** Nodes that this call takes off the page. */
const leaving = ({ name, self }: Call): Node[] => {
  if (name === 'replaceChildren') return childrenOf(self);
  return name === 'replaceWith' || name === 'outerHTML' || name === 'remove' ? [self] : [];
};

const insert: Handler = (records, call) => {
  const moved = nodesIn(call.args);
  for (const node of [...moved, ...leaving(call)]) records.settle(node);
  const gap = GAPS[call.name]?.(call.self, call.args) ?? null;
  const fills = gap?.parent === call.self && isConnected(call.self) && isHollow(call.self);
  const result = call.run();
  for (const node of moved) records.mark(node, call.take);
  if (gap) records.markGap(gap, call.take);
  if (fills && !isHollow(call.self)) records.markInside(call.self, call.take(), true);
  return result;
};

const remove: Handler = (records, call) => {
  for (const node of [...nodesIn(call.args), ...leaving(call)]) records.settle(node);
  return call.run();
};

const replaceInside: Handler = (records, call) => {
  const fills = isConnected(call.self) && isHollow(call.self);
  const result = call.run();
  records.markInside(call.self, call.take(), fills);
  return result;
};

const changeText: Handler = (records, call) => {
  const result = call.run();
  if (isConnected(call.self)) records.mark(call.self, call.take);
  return result;
};

/** New words in an old element: the words are the script's, the element is not. */
const setWords: Handler = (records, call) => {
  if (nodeTypeOf(call.self) === TEXT) return changeText(records, call);
  const fills = isConnected(call.self) && isHollow(call.self);
  const result = call.run();
  if (!isConnected(call.self)) return result;
  if (fills && !isHollow(call.self)) records.markInside(call.self, call.take(), true);
  for (const child of childrenOf(call.self)) records.mark(child, call.take);
  return result;
};

const markResult: Handler = (records, call) => {
  const result = call.run();
  if (isNode(result)) records.mark(result, call.take);
  return result;
};

/** The parser puts written markup straight after the script that wrote it. */
const write: Handler = (records, call) => {
  const script = (call.self as Document).currentScript;
  const parent = script?.parentNode;
  const result = call.run();
  if (script && parent) records.markGap({ parent, after: script, before: null }, call.take);
  return result;
};

type Slot = 'value' | 'set';
const TABLE: readonly (readonly [holders: string, names: string, slot: Slot, handler: Handler])[] = [
  ['Node', 'appendChild insertBefore replaceChild', 'value', insert],
  ['Element Document DocumentFragment', 'append prepend replaceChildren moveBefore', 'value', insert],
  ['Element CharacterData', 'before after replaceWith', 'value', insert],
  ['Element', 'insertAdjacentHTML insertAdjacentElement insertAdjacentText', 'value', insert],
  ['Element', 'outerHTML', 'set', insert],
  ['Node', 'removeChild', 'value', remove],
  ['Element CharacterData', 'remove', 'value', remove],
  ['Element ShadowRoot', 'innerHTML', 'set', replaceInside],
  ['Element ShadowRoot', 'setHTMLUnsafe setHTML', 'value', replaceInside],
  ['Node', 'textContent', 'set', setWords],
  ['HTMLElement', 'innerText', 'set', setWords],
  ['CharacterData', 'data', 'set', changeText],
  ['Node', 'nodeValue', 'set', changeText],
  ['HTMLTableElement HTMLTableSectionElement', 'insertRow', 'value', markResult],
  ['HTMLTableElement', 'createTHead createTBody createTFoot createCaption', 'value', markResult],
  ['HTMLTableRowElement', 'insertCell', 'value', markResult],
  ['Range', 'insertNode', 'value', insert],
  ['Document', 'write writeln', 'value', write],
];

/** Deep enough to see past a framework to the file that called it. */
const FRAMES = 30;

/** Two extras of the browser's Error that the language does not promise. */
interface ErrorWithStacks {
  new (): Error;
  stackTraceLimit?: number;
  captureStackTrace?: (holder: object, above: Callable) => void;
}

const createTracer = (win: Win) => {
  const PageError = win.Error as ErrorWithStacks;
  const capture = PageError.captureStackTrace;
  /** Leaves out `wrapper` and everything it called, so the page's own frame comes first. */
  const trace = (wrapper: Callable): Trace => {
    const limit = PageError.stackTraceLimit;
    const holder: Trace = {};
    try {
      PageError.stackTraceLimit = FRAMES;
      if (capture) capture(holder, wrapper);
      PageError.stackTraceLimit = limit;
      return capture ? holder : new PageError();
    } catch {
      return holder;
    }
  };
  return trace;
};

/** A page can ask a function for its source. The answer has to be the browser's own. */
const keepSource = (win: Win, originals: WeakMap<object, object>) => {
  const proto = win.Function.prototype;
  const wrapped = new Proxy(proto.toString, {
    apply: (native, self: unknown, args) =>
      Reflect.apply(native, typeof self === 'function' ? (originals.get(self) ?? self) : self, args),
  });
  originals.set(wrapped, proto.toString);
  Object.defineProperty(proto, 'toString', { ...Object.getOwnPropertyDescriptor(proto, 'toString'), value: wrapped });
};

export const installHook = (win: Win, records: Records): void => {
  const originals = new WeakMap<object, object>();
  const trace = createTracer(win);

  const wrap = (native: Callable, name: string, handler: Handler): Callable => {
    const traps = {
      apply(target: Callable, self: unknown, args: unknown[]): unknown {
        const run = () => Reflect.apply(target, self, args);
        if (!isNode(self) && name !== 'insertNode') return run();
        let taken: Trace | undefined;
        const take = () => {
          taken ??= trace(traps.apply as Callable);
          return taken;
        };
        return handler(records, { name, self: self as Node, args, run, take });
      },
    };
    const wrapped = new Proxy(native, traps);
    originals.set(wrapped, native);
    return wrapped;
  };

  for (const [holders, names, slot, handler] of TABLE) {
    for (const holder of holders.split(' ')) {
      const proto = (win as unknown as Record<string, { prototype: object } | undefined>)[holder]?.prototype;
      for (const name of proto ? names.split(' ') : []) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name);
        const native = descriptor?.[slot] as Callable | undefined;
        if (native) Object.defineProperty(proto, name, { ...descriptor, [slot]: wrap(native, name, handler) });
      }
    }
  }
  keepSource(win, originals);
};
