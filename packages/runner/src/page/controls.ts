// What a control says about itself, read from the live page. Used twice: when the runner asks before a press,
// and by the guard at the press itself.
import { asksForMoney, type Told } from '../paying.ts';

const PRESSABLE =
  'button, a[href], input, select, textarea, summary, label, [onclick], [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"], [role="menuitemradio"], [role="tab"], [role="menuitem"]';
const INSIDE = 'button, a, summary, input[type="submit"], input[type="image"], input[type="button"], [role="button"]';
const BUTTON_INPUT = 'input[type="submit"], input[type="image"], input[type="button"], input[type="reset"]';
/** Boxes, lists and fields. Something is chosen or written there, and nothing is sent. */
const CHOICE = `input:not(${BUTTON_INPUT.replaceAll('input', '')}), option, select, textarea`;
const CHOICE_ROLE = /^(?:checkbox|radio|switch|option|menuitemradio)$/;
const LONGEST = 400;

/** Parts that a page keeps closed. They are noted as they are made, because nobody can ask for them later. */
const closed = new WeakMap<Element, ShadowRoot>();

/** Has to run before any script of the page. */
export const watchClosedParts = (win: Window & typeof globalThis) => {
  const { attachShadow } = win.Element.prototype;
  win.Element.prototype.attachShadow = function attach(this: Element, init: ShadowRootInit) {
    const root = Reflect.apply(attachShadow, this, [init]) as ShadowRoot;
    if (root.mode === 'closed') closed.set(this, root);
    return root;
  };
};

/** What a closed part holds, or nothing when none was noted here. */
export const closedPartOf = (element: Element): ShadowRoot | undefined => closed.get(element);

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim().slice(0, LONGEST);

/** The nearest thing that can be pressed. Some shops use plain boxes, and only the hand over them says so. */
export const pressableAt = (hit: Element): Element => {
  const known = hit.closest(PRESSABLE);
  if (known) return known;
  let box = hit;
  for (let up: Element | null = hit; up; up = up.parentElement) if (getComputedStyle(up).cursor === 'pointer') box = up;
  return box;
};

const PRESSED_INPUT = /^(?:submit|button|image|reset)$/;
const writtenOn = (element: Element) =>
  element instanceof HTMLInputElement && PRESSED_INPUT.test(element.type) ? element.value : '';

/** Two words on two lines have no space between them in the markup, so each piece of text is set apart. */
const piecesOf = (element: Element): string => {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const pieces: string[] = [];
  while (walker.nextNode()) pieces.push(walker.currentNode.nodeValue ?? '');
  return pieces.join(' ');
};

const MOST = 20;
/** Words can also be drawn by a style sheet, where no text of the page holds them. */
const drawnOn = (element: Element): string =>
  [element, ...[...element.querySelectorAll('*')].slice(0, MOST)]
    .flatMap((part) => ['::before', '::after'].map((name) => getComputedStyle(part, name).content))
    .filter((content) => content.startsWith('"'))
    .map((content) => content.slice(1, -1))
    .join(' ');

const pointedTo = (element: Element) =>
  (element.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .map((id) => (id ? element.ownerDocument.getElementById(id)?.textContent : ''))
    .join(' ');

export const wordsOf = (element: Element): string[] =>
  [
    piecesOf(element),
    element.textContent,
    drawnOn(element),
    writtenOn(element),
    ...['aria-label', 'title', 'alt', 'data-label'].map((name) => element.getAttribute(name)),
    ...[...element.querySelectorAll('img[alt], [aria-label]')].map(
      (inner) => inner.getAttribute('alt') ?? inner.getAttribute('aria-label'),
    ),
    pointedTo(element),
    ...('labels' in element ? [...((element.labels as NodeListOf<HTMLLabelElement> | null) ?? [])] : []).map(
      (label) => label.textContent,
    ),
  ]
    .map(clean)
    .filter((text) => text !== '');

const namesOf = (element: Element): string[] =>
  ['id', 'name', 'data-testid', 'data-action', 'formaction']
    .map((name) => element.getAttribute(name) ?? '')
    .filter((name) => name !== '');

export const isChoice = (element: Element): boolean => {
  const own = element instanceof HTMLLabelElement ? (element.control ?? element) : element;
  return own.matches(CHOICE) || CHOICE_ROLE.test(own.getAttribute('role') ?? '');
};

const FRAMES = 'iframe, object, embed';
const paysIn = (root: ParentNode): string[] =>
  [...root.querySelectorAll(INSIDE)].flatMap((inner) => wordsOf(inner).filter(asksForMoney).slice(0, 1));

/** What a closed part would do is asked of the part itself. One that was closed in the markup stays unknown. */
export const closedIn = (element: Element): string[] => {
  const root = closed.get(element);
  if (root)
    return root.querySelector(FRAMES)
      ? ['a frame']
      : [...paysIn(root), ...[clean(root.textContent)].filter(asksForMoney)];
  const isUnknown = element.localName.includes('-') && !element.shadowRoot && wordsOf(element).length === 0;
  return isUnknown ? ['a closed part'] : [];
};

/** What a press somewhere inside would reach. A frame of another site could hold anything. */
const holdsOf = (element: Element): string[] =>
  element.matches(FRAMES) || element.querySelector(FRAMES)
    ? ['a frame']
    : [...paysIn(element), ...[element, ...element.querySelectorAll('*')].flatMap(closedIn)];

/** What the last look at the page knows and the control itself does not say. */
export type Known = Pick<Told, 'kind' | 'isAtPayment'>;
export const NOTHING_KNOWN: Known = { kind: '', isAtPayment: false };

export const tellOf = (hit: Element, known: Known = NOTHING_KNOWN): Told => {
  const element = pressableAt(hit);
  return {
    ...known,
    words: [...new Set([...wordsOf(element), ...wordsOf(hit)])],
    names: namesOf(element),
    isChoice: isChoice(element),
    holds: [...new Set([...holdsOf(element), ...holdsOf(hit)])],
  };
};
