// Says what the shopper pressed in a way that can find it again on another visit: by its role and name,
// by its words, or by a short path. All of it goes through the same mask as an observation.
import type { Target } from '@straight-audit/core';
import { attributeOf, documentOf, encloses, parentOf, rootOf, tagOf } from '../page/dom.ts';
import { createLook } from '../page/look.ts';
import { createNames } from '../page/names.ts';
import { cut } from '../page/text.ts';
import { type Page, type ShadowOf, type Spot, walkPage } from '../page/walk.ts';
import { createPrivacy, maskRuns } from '../privacy/mask.ts';
import type { TypedValues } from '../privacy/needles.ts';

const INPUT_ROLES: Readonly<Record<string, string>> = {
  checkbox: 'checkbox',
  radio: 'radio',
  button: 'button',
  submit: 'button',
  image: 'button',
  reset: 'button',
  number: 'spinbutton',
  range: 'slider',
  search: 'searchbox',
};
const TAG_ROLES: ReadonlyMap<string, string> = new Map([
  ['button', 'button'],
  ['a', 'link'],
  ['select', 'combobox'],
  ['textarea', 'textbox'],
  ['dialog', 'dialog'],
]);

const roleOf = (element: Element): string => {
  const said = attributeOf(element, 'role');
  if (said) return said;
  const tag = tagOf(element);
  if (tag !== 'input') return TAG_ROLES.get(tag) ?? '';
  return INPUT_ROLES[(attributeOf(element, 'type') ?? '').toLowerCase()] ?? 'textbox';
};

/** Made by a framework or a database, so it will be another one on the next visit. */
const MADE_UP = /\d{3,}|^:|[\da-f]{8,}/i;
const LONGEST_PATH = 400;

const anchorsOf = (element: Element): string[] => {
  const id = attributeOf(element, 'id');
  const name = attributeOf(element, 'name');
  const value = roleOf(element) === 'radio' ? attributeOf(element, 'value') : null;
  const choice = value ? `[value=${CSS.escape(value)}]` : '';
  return [
    ...(id && !MADE_UP.test(id) ? [`#${CSS.escape(id)}`] : []),
    ...(name && !MADE_UP.test(name) ? [`${tagOf(element)}[name=${CSS.escape(name)}]${choice}`] : []),
  ];
};

const stepOf = (element: Element): string => {
  const tag = CSS.escape(tagOf(element));
  const alike = [...(element.parentElement?.children ?? [])].filter((other) => tagOf(other) === tagOf(element));
  return alike.length > 1 ? `${tag}:nth-of-type(${alike.indexOf(element) + 1})` : tag;
};

/** The shortest path that leads to this element alone. Inside a shadow root it starts at its host. */
export const pathTo = (element: Element, scrub: (text: string) => string): string => {
  const root = rootOf(element);
  if (!('querySelectorAll' in root)) return '';
  const tree = root as Document | ShadowRoot;
  const isAlone = (path: string) => scrub(path) === path && tree.querySelectorAll(path).length === 1;
  const steps: string[] = [];
  for (let at: Element | null = element; at; at = at.parentElement) {
    const rest = steps.map((step) => ` > ${step}`).join('');
    const anchored = anchorsOf(at)
      .map((anchor) => anchor + rest)
      .find(isAlone);
    steps.unshift(stepOf(at));
    const path = anchored ?? steps.join(' > ');
    if (anchored === undefined && !isAlone(path)) continue;
    const host = 'host' in tree ? `${pathTo(tree.host, scrub)} ` : '';
    return (host + path).length <= LONGEST_PATH ? host + path : '';
  }
  return '';
};

const spotOf = (page: Page, element: Element): Spot => {
  const known = Object.values(page.spots)
    .flat()
    .find((spot) => spot.element === element);
  if (known) return known;
  const first = page.runs.findIndex(({ node }) => encloses(element, node));
  const scene = page.roots.find((root) => root.scene.doc === documentOf(element))?.scene ?? page.scene;
  const from = first < 0 ? page.runs.length : first;
  return { element, tag: tagOf(element), role: attributeOf(element, 'role'), from, at: 0, scene };
};

export const describeTarget = (doc: Document, element: Element, typed: TypedValues, shadowOf?: ShadowOf): Target => {
  const page = walkPage(doc, shadowOf);
  const privacy = createPrivacy(page, typed);
  maskRuns(page, privacy);
  const look = createLook(doc);
  const names = createNames(page, privacy.scrub, ({ parent, scene }) => look.isSeen(parent, scene));
  const spot = spotOf(page, element);
  // The words of a list to choose from are its options, which is too much and may be about the shopper.
  const text = spot.tag === 'select' ? '' : names.textIn(spot);
  return {
    role: cut(roleOf(element), 40),
    name: cut(names.nameOf(spot), 200),
    text: cut(text, 200),
    css: pathTo(element, privacy.scrub),
  };
};

/** What a press on this element was meant for: the nearest thing that can be pressed. */
const PRESSABLE =
  'button, a[href], input, select, textarea, summary, label, [onclick], [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"], [role="menuitemradio"], [role="tab"], [role="menuitem"]';

export const pressedAt = (hit: Element): Element | null => {
  for (let up: Element | null = hit; up; up = parentOf(up)) if (up.matches(PRESSABLE)) return up;
  // Some shops use plain boxes as buttons. The hand over them is the only sign, and it is inherited.
  let box: Element | null = null;
  for (let up: Element | null = hit; up; up = parentOf(up)) if (getComputedStyle(up).cursor === 'pointer') box = up;
  return box;
};
