// A page can shadow what it likes: a form with a field named "parentElement" answers with that field, and
// a script can replace a getter. So the getters are taken from the prototypes once, when this file loads.
// It also loads in a service worker, where there are no nodes, so nothing here may fail at that point.

type Holders = Readonly<Record<string, { readonly prototype: object } | undefined>>;
type Callable = (...args: never[]) => unknown;

const missing: Callable = () => {
  throw new Error('This needs a page.');
};

const descriptorOf = (holder: string, key: string) => {
  const proto = (globalThis as unknown as Holders)[holder]?.prototype;
  return proto && Object.getOwnPropertyDescriptor(proto, key);
};

/** `uncurried(fn)(self, a)` is `fn.call(self, a)`, out of reach of a page that replaces `call`. */
export const uncurried = <F>(fn: Callable) => Function.prototype.call.bind(fn) as unknown as F;
const getter = <T, V>(holder: string, key: string) =>
  uncurried<(self: T) => V>((descriptorOf(holder, key)?.get as Callable | undefined) ?? missing);
const method = <F>(holder: string, key: string) =>
  uncurried<F>((descriptorOf(holder, key)?.value as Callable | undefined) ?? missing);

export const nodeTypeOf = getter<Node, number>('Node', 'nodeType');
export const parentNodeOf = getter<Node, Node | null>('Node', 'parentNode');
const parentElementOf = getter<Node, Element | null>('Node', 'parentElement');
export const rootOf = method<(self: Node) => Node>('Node', 'getRootNode');
export const firstChildOf = getter<Node, ChildNode | null>('Node', 'firstChild');
export const lastChildOf = getter<Node, ChildNode | null>('Node', 'lastChild');
export const nextSiblingOf = getter<Node, ChildNode | null>('Node', 'nextSibling');
export const previousSiblingOf = getter<Node, ChildNode | null>('Node', 'previousSibling');
export const isConnected = getter<Node, boolean>('Node', 'isConnected');
export const documentOf = getter<Node, Document | null>('Node', 'ownerDocument');
export const holds = method<(self: Node, other: Node) => boolean>('Node', 'contains');
export const dataOf = getter<CharacterData, string>('CharacterData', 'data');
export const textContentOf = getter<Node, string | null>('Node', 'textContent');

export const tagOf = getter<Element, string>('Element', 'localName');
export const attributeOf = method<(self: Element, name: string) => string | null>('Element', 'getAttribute');
export const hasAttribute = method<(self: Element, name: string) => boolean>('Element', 'hasAttribute');
export const hasAttributes = method<(self: Element) => boolean>('Element', 'hasAttributes');
export const attributeNamesOf = method<(self: Element) => string[]>('Element', 'getAttributeNames');
export const boxOf = method<(self: Element) => DOMRect>('Element', 'getBoundingClientRect');
export const matches = method<(self: Element, selector: string) => boolean>('Element', 'matches');
export const closest = method<(self: Element, selector: string) => Element | null>('Element', 'closest');
export const openShadowOf = getter<Element, ShadowRoot | null>('Element', 'shadowRoot');
export const isShown = method<(self: Element, options: object) => boolean>('Element', 'checkVisibility');
const hostOf = getter<ShadowRoot, Element>('ShadowRoot', 'host');

export const elementAt = method<(self: Document, x: number, y: number) => Element | null>(
  'Document',
  'elementFromPoint',
);
/** From the top down. */
export const elementsAt = method<(self: Document, x: number, y: number) => Element[]>('Document', 'elementsFromPoint');

export const isChecked = getter<HTMLInputElement, boolean>('HTMLInputElement', 'checked');
export const inputLabelsOf = getter<HTMLInputElement, NodeListOf<HTMLLabelElement> | null>(
  'HTMLInputElement',
  'labels',
);
export const frameDocumentOf = getter<HTMLIFrameElement, Document | null>('HTMLIFrameElement', 'contentDocument');

export const ELEMENT = 1;
export const TEXT = 3;
const FRAGMENT = 11;

export const isElement = (node: Node | null): node is Element => node !== null && nodeTypeOf(node) === ELEMENT;

/** The element above, stepping out of an open shadow root to the element that holds it. */
export const parentOf = (node: Node): Element | null => {
  const parent = parentElementOf(node);
  if (parent !== null) return parent;
  const root = parentNodeOf(node);
  return root !== null && isShadowRoot(root) ? hostOf(root) : null;
};

const isShadowRoot = (node: Node): node is ShadowRoot => nodeTypeOf(node) === FRAGMENT && 'host' in node;

/** Like `contains`, but a shadow root counts as inside the element that holds it. */
export const encloses = (outer: Element, node: Node): boolean => {
  if (holds(outer, node)) return true;
  const root = rootOf(node);
  return isShadowRoot(root) && encloses(outer, hostOf(root));
};
