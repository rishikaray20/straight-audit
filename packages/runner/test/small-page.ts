// A page made by hand: elements, a window and events, just large enough for the rules that read a page. The same
// rules run on real pages in test/browser. Here each odd case is one line, and needs no browser.
import { vi } from 'vitest';

interface Looks {
  readonly cursor?: string;
  readonly position?: string;
  readonly before?: string;
  readonly isHidden?: boolean;
}
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface Traits {
  readonly looks?: Looks;
  readonly box?: Box;
  readonly checked?: boolean;
  /** What stands inside a frame. Null when it is of another site. */
  readonly inside?: SmallDocument | null;
}
type Attributes = Readonly<Record<string, string>>;
type Child = SmallElement | string;

const PART = /\[([\w-]+)(?:="([^"]*)")?\]|:not\(([^)]*)\)/g;

/** One selector without spaces: a tag, attributes, and `:not()` around the same. */
const fits = (element: SmallElement, selector: string): boolean => {
  const tag = /^[a-z]+/.exec(selector)?.[0];
  if (tag !== undefined && tag !== element.tag) return false;
  return [...selector.matchAll(PART)].every(([, name = '', value, not]) => {
    if (not !== undefined) return !element.matches(not);
    const own = element.getAttribute(name);
    return value === undefined ? own !== null : own === value;
  });
};

export class SmallDocument {
  readonly URL: string;
  readonly documentElement = { clientWidth: 1000, clientHeight: 800 };
  defaultView: { readonly frameElement: SmallElement | null } | null = { frameElement: null };
  root: SmallElement | null = null;

  constructor(url = 'https://shop.example.in/') {
    this.URL = url;
  }
  getElementById(id: string): SmallElement | null {
    return this.root?.querySelectorAll('*').find((element) => element.getAttribute('id') === id) ?? null;
  }
  createTreeWalker(element: SmallElement) {
    const texts = element.texts();
    let at = -1;
    const walker = {
      currentNode: { nodeValue: '' },
      nextNode() {
        at += 1;
        walker.currentNode = { nodeValue: texts[at] ?? '' };
        return at < texts.length;
      },
    };
    return walker;
  }
}

/** The page the tests stand in. */
export const page = new SmallDocument();

export class SmallElement {
  readonly tag: string;
  readonly attributes: Attributes;
  readonly traits: Traits;
  readonly childNodes: readonly Child[];
  parentElement: SmallElement | null = null;
  parentNode: SmallElement | SmallShadow | null = null;
  ownerDocument: SmallDocument = page;

  constructor(tag: string, attributes: Attributes, traits: Traits, childNodes: readonly Child[]) {
    this.tag = tag;
    this.attributes = attributes;
    this.traits = traits;
    this.childNodes = childNodes;
    for (const child of this.children) {
      child.parentElement = this;
      child.parentNode = this;
    }
  }

  get localName(): string {
    return this.tag;
  }
  get children(): SmallElement[] {
    return this.childNodes.filter((child) => child instanceof SmallElement);
  }
  get previousElementSibling(): SmallElement | null {
    const siblings = this.parentElement?.children ?? [];
    return siblings[siblings.indexOf(this) - 1] ?? null;
  }
  texts(): string[] {
    return this.childNodes.flatMap((child) => (child instanceof SmallElement ? child.texts() : [child]));
  }
  get textContent(): string {
    return this.texts().join('');
  }
  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }
  matches(selectors: string): boolean {
    return selectors.split(/,(?![^(]*\))/).some((selector) => fits(this, selector.trim()));
  }
  closest(selectors: string): SmallElement | null {
    return this.matches(selectors) ? this : (this.parentElement?.closest(selectors) ?? null);
  }
  querySelectorAll(selectors: string): SmallElement[] {
    return this.children.flatMap((child) => [
      ...(child.matches(selectors) ? [child] : []),
      ...child.querySelectorAll(selectors),
    ]);
  }
  querySelector(selectors: string): SmallElement | null {
    return this.querySelectorAll(selectors)[0] ?? null;
  }
  contains(other: SmallElement | null): boolean {
    return other !== null && (other === this || this.contains(other.parentElement));
  }

  get box(): Box {
    return this.traits.box ?? { x: 0, y: 0, w: 100, h: 20 };
  }
  get clientWidth(): number {
    return this.box.w;
  }
  get clientHeight(): number {
    return this.box.h;
  }
  readonly clientLeft = 1;
  readonly clientTop = 1;
  getBoundingClientRect() {
    const { x, y, w, h } = this.box;
    return { left: x, top: y, width: w, height: h };
  }
  checkVisibility(): boolean {
    return this.traits.looks?.isHidden !== true;
  }
}

export class SmallInput extends SmallElement {
  form: SmallElement | null = null;
  labels: SmallElement[] = [];
  get type(): string {
    return this.getAttribute('type') ?? 'text';
  }
  get value(): string {
    return this.getAttribute('value') ?? '';
  }
  get checked(): boolean {
    return this.traits.checked === true;
  }
}
export class SmallLabel extends SmallElement {
  control: SmallElement | null = null;
}
export class SmallSelect extends SmallElement {}
class SmallFrame extends SmallElement {
  get contentDocument(): SmallDocument | null {
    return this.traits.inside ?? null;
  }
}
export class SmallShadow {
  readonly host: SmallElement;
  constructor(host: SmallElement) {
    this.host = host;
  }
}

const KINDS: Readonly<Record<string, typeof SmallElement>> = {
  ...{ input: SmallInput, label: SmallLabel, select: SmallSelect, iframe: SmallFrame },
};

/** `make('button', { id: 'go' }, 'Pay now')` */
export const make = (tag: string, attributes: Attributes = {}, ...children: Child[]): SmallElement =>
  new (KINDS[tag] ?? SmallElement)(tag, attributes, {}, children);
export const makeWith = (traits: Traits, tag: string, attributes: Attributes = {}, ...children: Child[]) =>
  new (KINDS[tag] ?? SmallElement)(tag, attributes, traits, children);

/** The rules ask for elements of a real page, and use only the parts that are made above. */
export const real = (element: SmallElement): Element => element as unknown as Element;

export class SmallEvent {
  readonly type: string;
  readonly target: SmallElement;
  readonly key: string;
  readonly submitter: SmallElement | null;
  isStopped = false;
  isPrevented = false;

  constructor(type: string, target: SmallElement, { key = '', submitter = null as SmallElement | null } = {}) {
    this.type = type;
    this.target = target;
    this.key = key;
    this.submitter = submitter;
  }
  composedPath() {
    return [this.target];
  }
  preventDefault() {
    this.isPrevented = true;
  }
  stopImmediatePropagation() {
    this.isStopped = true;
  }
}

type Listener = (event: SmallEvent) => void;

export const createWindow = () => {
  const listeners = new Map<string, Listener[]>();
  const win = {
    ...{ document: page, performance, setTimeout, Element: SmallElement },
    MutationObserver: class {
      observe() {}
    },
    addEventListener(name: string, listener: Listener) {
      listeners.set(name, [...(listeners.get(name) ?? []), listener]);
    },
  };
  return {
    win: win as unknown as Window & typeof globalThis,
    send(event: SmallEvent): SmallEvent {
      for (const listener of listeners.get(event.type) ?? []) if (!event.isStopped) listener(event);
      return event;
    },
  };
};

/** Has to run before the rules are loaded, because they take what they need from the page at that moment. */
export const standInPage = () => {
  const globals = {
    ...{ document: page, Element: SmallElement, Event: SmallEvent, ShadowRoot: SmallShadow },
    ...{ HTMLInputElement: SmallInput, HTMLLabelElement: SmallLabel, HTMLSelectElement: SmallSelect },
    NodeFilter: { SHOW_TEXT: 4 },
    getComputedStyle: ({ traits: { looks = {} } }: SmallElement, pseudo?: string) => ({
      cursor: looks.cursor ?? 'auto',
      position: looks.position ?? 'static',
      content: pseudo === '::before' && looks.before !== undefined ? `"${looks.before}"` : 'none',
    }),
  };
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);
};
