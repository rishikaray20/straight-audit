// The one walk of the page. It visits each node once, in the order a person reads, and only collects:
// no geometry, no styles, no decisions. Open shadow roots and frames of the same site are followed.
import {
  attributeOf,
  dataOf,
  ELEMENT,
  encloses,
  firstChildOf,
  frameDocumentOf,
  hasAttribute,
  hasAttributes,
  holds,
  matches,
  nextSiblingOf,
  nodeTypeOf,
  openShadowOf,
  parentOf,
  TEXT,
  tagOf,
} from './dom.ts';

/** One document: the page itself, or a frame inside it that may be read. */
export interface Scene {
  readonly doc: Document;
  /** The frame that shows it, and the scene that frame is in. */
  readonly frame?: { readonly element: Element; readonly scene: Scene };
}

/** A piece of text as it stands in the page. `text` is what may be used: private parts are masked later. */
export interface Run {
  readonly node: Text;
  readonly parent: Element;
  readonly index: number;
  readonly scene: Scene;
  /** True after a line break, so two lines of an address are not read as one. */
  readonly afterBreak: boolean;
  /** The element that sets the line this run is in. */
  readonly block: Element;
  /** True inside an open shadow root, where "is this inside that" takes more than one question. */
  readonly hosted: boolean;
  text: string;
  /** Whether a person could see it. Filled in when first asked, because it is asked often. */
  seen?: boolean;
}

/** Whether the run is inside the element. Asked thousands of times, so the usual case is one question. */
export const hasRun = (outer: Element, { node, hosted }: Run): boolean =>
  hosted ? encloses(outer, node) : holds(outer, node);

/**
 * How a host looks into a closed shadow root. Null when there is none, and nothing when it cannot tell.
 * A page itself can only see the open ones.
 */
export type ShadowOf = (element: Element) => ShadowRoot | null | undefined;

/** An element worth a second look, and the first run that could be inside it. */
export interface Spot {
  readonly element: Element;
  readonly tag: string;
  readonly role: string | null;
  readonly from: number;
  /** Its place among all nodes, for putting things in reading order. */
  readonly at: number;
  readonly scene: Scene;
}

type Kind = 'control' | 'link' | 'input' | 'field' | 'label' | 'frame' | 'dialog' | 'heading' | 'data' | 'canvas';

export interface Page {
  /** The outermost document. */
  readonly scene: Scene;
  readonly runs: Run[];
  readonly spots: Readonly<Record<Kind, Spot[]>>;
  /** Elements that are drawn by a shadow root nobody may read. */
  readonly closed: Spot[];
  /** Every tree that was walked: the page, open shadow roots and readable frames. */
  readonly roots: { readonly node: Element | ShadowRoot; readonly scene: Scene }[];
  /** How many nodes were visited, so a test can hold the walk to one. */
  readonly visited: number;
}

/** Maps, not plain objects: a page may hold an element called "constructor". */
const BY_TAG: ReadonlyMap<string, Kind> = new Map([
  ['button', 'control'],
  ['summary', 'control'],
  ['a', 'link'],
  ['input', 'input'],
  ['select', 'field'],
  ['textarea', 'field'],
  ['label', 'label'],
  ['iframe', 'frame'],
  ['frame', 'frame'],
  ['object', 'frame'],
  ['embed', 'frame'],
  ['dialog', 'dialog'],
  ['h1', 'heading'],
  ['h2', 'heading'],
  ['h3', 'heading'],
  ['h4', 'heading'],
  ['script', 'data'],
  ['canvas', 'canvas'],
]);
const BY_ROLE: ReadonlyMap<string, Kind> = new Map([
  ['dialog', 'dialog'],
  ['alertdialog', 'dialog'],
  ['button', 'control'],
  ['link', 'link'],
  ['checkbox', 'control'],
  ['radio', 'control'],
  ['switch', 'control'],
  ['option', 'control'],
  ['menuitemradio', 'control'],
  ['heading', 'heading'],
  ['textbox', 'field'],
  ['searchbox', 'field'],
  ['combobox', 'field'],
  ['spinbutton', 'field'],
]);
/** Nothing inside these is text on the page. What is typed in a field must never be read as one. */
const SEALED = new Set(
  'script style noscript template svg math select textarea object embed iframe frame canvas audio video head datalist'.split(
    ' ',
  ),
);

/** One question to the browser instead of four, because it is asked of every element. */
const SAYS_MORE = '[role], [contenteditable], [onclick], [tabindex="0"]';

const kindOf = (element: Element, tag: string): Kind | undefined => {
  const plain = BY_TAG.get(tag);
  if (!hasAttributes(element) || !matches(element, SAYS_MORE)) return plain;
  const known = BY_ROLE.get(attributeOf(element, 'role') ?? '') ?? plain;
  if (known) return known;
  if (isEditable(element)) return 'field';
  return hasAttribute(element, 'onclick') || hasAttribute(element, 'tabindex') ? 'control' : undefined;
};

const isEditable = (element: Element): boolean => {
  const editable = attributeOf(element, 'contenteditable');
  return editable !== null && editable !== 'false';
};

/** Elements that are part of a sentence. */
export const INLINE: ReadonlySet<string> = new Set(
  'a abbr b bdi bdo big cite code data del dfn em font i ins kbd label mark q s samp small span strike strong sub sup time tt u var'.split(
    ' ',
  ),
);

/** The nearest element that is not just part of a sentence. */
const blockAround = (element: Element): Element => {
  let block = element;
  while (INLINE.has(tagOf(block))) {
    const parent = parentOf(block);
    if (!parent) break;
    block = parent;
  }
  return block;
};

/** Far more than anybody writes in one piece. What follows it is not read. */
export const LONGEST_RUN = 10_000;
const isBlank = (text: string) => !/\S/.test(text);

/** Moves past everything inside the current node. */
const skipInside = (walker: TreeWalker): Node | null => {
  let next = walker.nextSibling();
  while (next === null && walker.parentNode() !== null) next = walker.nextSibling();
  return next;
};

const SHOW = 1 | 4;
const DEEPEST = 12;

/** What has been collected so far. */
interface Store {
  readonly shadowOf: ShadowOf | undefined;
  readonly runs: Run[];
  readonly closed: Spot[];
  readonly roots: { readonly node: Element | ShadowRoot; readonly scene: Scene }[];
  readonly spots: Record<Kind, Spot[]>;
  visited: number;
  afterBreak: boolean;
}

const createStore = (shadowOf: ShadowOf | undefined): Store => ({
  shadowOf,
  runs: [],
  closed: [],
  roots: [],
  spots: {
    control: [],
    link: [],
    input: [],
    field: [],
    label: [],
    frame: [],
    dialog: [],
    heading: [],
    data: [],
    canvas: [],
  },
  visited: 0,
  afterBreak: false,
});

const readText = (store: Store, node: Text, scene: Scene, hosted: boolean): void => {
  const data = dataOf(node);
  const text = data.length > LONGEST_RUN ? data.slice(0, LONGEST_RUN) : data;
  if (isBlank(text)) return;
  const parent = parentOf(node);
  if (parent === null) return;
  const { runs, afterBreak } = store;
  const last = runs.at(-1);
  const block = last?.parent === parent ? last.block : blockAround(parent);
  runs.push({ node, parent, index: runs.length, scene, text, afterBreak, block, hosted });
  store.afterBreak = false;
};

/** The only plain elements that can have a shadow root. */
const HOSTS = new Set(
  'article aside blockquote body div footer h1 h2 h3 h4 h5 h6 header main nav p section span'.split(' '),
);

/** Nothing inside but spaces and notes: what is on the screen there is drawn by a root this page cannot see. */
const showsNothing = (element: Element): boolean => {
  for (let child = firstChildOf(element); child; child = nextSiblingOf(child))
    if (nodeTypeOf(child) === ELEMENT || (nodeTypeOf(child) === TEXT && !isBlank(dataOf(child as Text)))) return false;
  return true;
};

/** Goes into a frame of the same site or an open shadow root, as if it were written in place. */
const follow = (store: Store, element: Element, tag: string, scene: Scene, depth: number): void => {
  if (depth >= DEEPEST) return;
  if (tag === 'iframe') {
    const inner = readableDocument(element as HTMLIFrameElement);
    if (inner?.documentElement)
      walkFrom(store, inner.documentElement, { doc: inner, frame: { element, scene } }, depth + 1);
    return;
  }
  const isCustom = tag.includes('-');
  if (!isCustom && !HOSTS.has(tag)) return;
  const shadow = openShadowOf(element) ?? store.shadowOf?.(element);
  if (shadow) walkFrom(store, shadow, scene, depth + 1);
  else if (shadow === undefined && isCustom && showsNothing(element))
    store.closed.push({ element, tag, role: null, from: store.runs.length, at: store.visited, scene });
};

/** Notes the element, and answers whether what is inside it should be passed over. */
const readElement = (store: Store, element: Element, scene: Scene, depth: number): boolean => {
  const tag = tagOf(element);
  const kind = kindOf(element, tag);
  if (tag === 'br') store.afterBreak = true;
  if (kind)
    store.spots[kind].push({
      ...{ element, tag, scene, role: attributeOf(element, 'role') },
      ...{ from: store.runs.length, at: store.visited },
    });
  follow(store, element, tag, scene, depth);
  return SEALED.has(tag) || (kind === 'field' && isEditable(element));
};

const walkFrom = (store: Store, root: Element | ShadowRoot, scene: Scene, depth: number): void => {
  store.roots.push({ node: root, scene });
  const walker = scene.doc.createTreeWalker(root, SHOW);
  const hosted = nodeTypeOf(root) !== ELEMENT;
  let node = walker.nextNode();
  while (node) {
    store.visited += 1;
    const isText = nodeTypeOf(node) === TEXT;
    if (isText) readText(store, node as Text, scene, hosted);
    const pass = !isText && readElement(store, node as Element, scene, depth);
    node = pass ? skipInside(walker) : walker.nextNode();
  }
};

export const walkPage = (doc: Document, shadowOf?: ShadowOf): Page => {
  const store = createStore(shadowOf);
  const scene = { doc };
  if (doc.documentElement) walkFrom(store, doc.documentElement, scene, 0);
  const { runs, spots, closed, roots, visited } = store;
  return { scene, runs, spots, closed, roots, visited };
};

const isElsewhere = (address: string | null) => address !== null && !/^\s*(?:about:|javascript:|$)/i.test(address);

export const readableDocument = (frame: HTMLIFrameElement): Document | null => {
  try {
    const inner = frameDocumentOf(frame);
    // Until its page arrives a frame shows an empty one of this site, which says nothing about what is coming.
    return inner?.URL === 'about:blank' && isElsewhere(attributeOf(frame, 'src')) ? null : inner;
  } catch {
    return null;
  }
};
