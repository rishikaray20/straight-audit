// Remembers which script put each element on the page. It runs in the page's own world before any page
// script, wraps the insertion methods, and keeps the stack beside the element in a WeakMap.
import type { Origin, ScriptRef } from '@straight-audit/core';

export interface Attribution {
  readonly originOf: (element: Element) => Origin;
}

const FRAME = /at (?:(?:async )?(\S+) \()?(\S+?):\d+:\d+\)?/g;
const LIBRARY =
  /(?:^|[./-])(?:jquery|react|vue|preact|alpine|lodash|polyfill|runtime|vendors?|helpers?|vdom)(?:[./-]|$)/i;

const toScript = (href: string): ScriptRef | null => {
  if (!URL.canParse(href)) return null;
  const { origin, pathname } = new URL(href);
  const name = pathname.split('/').pop() || pathname;
  return { url: `${origin}${pathname}`.slice(0, 600), name: name.slice(0, 120), library: LIBRARY.test(name) };
};

/** Files on the stack, nearest first, each once, without this file. */
export const readStack = (stack: string, own: string): ScriptRef[] => {
  const seen = new Map<string, ScriptRef>();
  for (const [, , href = ''] of stack.matchAll(FRAME)) {
    const script = href === own ? null : toScript(href);
    if (script && !seen.has(script.url)) seen.set(script.url, script);
  }
  return [...seen.values()].slice(0, 12);
};

type Method = (this: Node, ...args: unknown[]) => unknown;
const INSERTS: readonly (readonly ['Node' | 'Element', string])[] = [
  ['Node', 'appendChild'],
  ['Node', 'insertBefore'],
  ['Element', 'append'],
];

const inserted = (args: readonly unknown[]): Node[] =>
  args.flatMap((value) => {
    if (value instanceof DocumentFragment) return [...value.childNodes];
    return value instanceof Node ? [value] : [];
  });

export const installAttribution = (win: Window & typeof globalThis): Attribution => {
  const stacks = new WeakMap<Node, Error>();
  const own = /\(?(\S+?):\d+:\d+\)?\s*$/m.exec(new Error().stack?.split('\n')[1] ?? '')?.[1] ?? '';
  for (const [holder, name] of INSERTS) {
    const proto = win[holder].prototype as unknown as Record<string, Method>;
    const original = proto[name];
    if (!original) continue;
    proto[name] = new Proxy(original, {
      apply(method, self: Node, args: unknown[]) {
        const error = new Error();
        const nodes = inserted(args);
        const result = Reflect.apply(method, self, args);
        for (const node of nodes) if (!stacks.has(node)) stacks.set(node, error);
        return result;
      },
    });
  }
  return {
    originOf(element) {
      for (let node: Element | null = element; node; node = node.parentElement) {
        const chain = readStack(stacks.get(node)?.stack ?? '', own);
        if (chain.length > 0) return { from: 'script', chain };
      }
      return { from: 'page' };
    },
  };
};
