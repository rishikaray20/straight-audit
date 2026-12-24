// Notes which of the shop's files put each element on the page. It is the lab's own check on the file
// named in each case, written apart from the product's hook so that one cannot repeat the other's mistake.
import type { Page } from 'playwright';
import { rootOf } from './player.ts';
import type { Sign } from './signs.ts';

declare global {
  var fileBehind: ((element: Element) => string) | undefined;
}

/** Runs in the page before its own scripts. `vdom.js` only does what another file asks of it. */
export const noteWriters = () => {
  const writers = new WeakMap<Node, string>();
  const caller = () =>
    [...(new Error().stack ?? '').matchAll(/assets\/([\w-]+\.js)/g)]
      .map(([, file]) => file)
      .find((file) => file !== 'vdom.js');
  const note = (nodes: Iterable<unknown>) => {
    const file = caller();
    for (const node of nodes) if (file && node instanceof Node) writers.set(node, file);
  };
  const { append, insertAdjacentHTML } = Element.prototype;
  const { appendChild } = Node.prototype;
  const inner = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Element.prototype.append = function (...nodes) {
    append.apply(this, nodes);
    note(nodes);
  };
  Node.prototype.appendChild = function <T extends Node>(node: T): T {
    appendChild.call(this, node);
    note([node]);
    return node;
  };
  Element.prototype.insertAdjacentHTML = function (place, html) {
    const known = new Set(this.children);
    insertAdjacentHTML.call(this, place, html);
    note([...this.children].filter((child) => !known.has(child)));
  };
  Object.defineProperty(Element.prototype, 'innerHTML', {
    ...inner,
    set(this: Element, html: string) {
      inner?.set?.call(this, html);
      note(this.children);
    },
  });
  globalThis.fileBehind = (element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const file = writers.get(node);
      if (file) return file;
    }
    return 'the page';
  };
};

/** The file that added a part, asked of the smallest element that holds all its words. */
export const writerOf = (page: Page, { css, text = '' }: Sign): Promise<string> =>
  rootOf(page)
    .locator(css)
    .first()
    .evaluate((found, words) => {
      const holds = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').includes(words);
      let element: Element = found;
      for (let child: Element | undefined = found; child; child = words ? [...child.children].find(holds) : undefined) {
        element = child;
      }
      return globalThis.fileBehind?.(element) ?? 'nobody looked';
    }, text);
