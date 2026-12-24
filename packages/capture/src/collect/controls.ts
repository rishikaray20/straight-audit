// Buttons, boxes and links with what they say, how large they are and how easy they are to read.
import { type Control, LIST_LIMIT, type Rect } from '@straight-audit/core';
import { attributeOf, encloses, parentOf } from '../page/dom.ts';
import { cut } from '../page/text.ts';
import { hasRun } from '../page/walk.ts';
import { findAmounts } from './amounts.ts';
import { createContrast } from './contrast.ts';
import type { Entry } from './entries.ts';
import type { Facts } from './facts.ts';
import { type Handle, isTickable } from './handles.ts';
import { overlayOf } from './overlays.ts';

const LEVELS = 6;

/** The nearest element that holds another control too. What stands together answers the same question. */
const sharedBox = (handle: Handle, neighbours: readonly (Handle | undefined)[]): Element | null => {
  let box = parentOf(handle.spot.element);
  for (let up = 0; box && up < LEVELS; up += 1) {
    const around = box;
    if (neighbours.some((other) => other && encloses(around, other.spot.element))) return around;
    box = parentOf(box);
  }
  return null;
};

export type GroupOf = (handle: Handle) => string;

/** Names each group: the dialog it is in, the name radio buttons share, or the box they stand in. */
export const groupHandles = (
  facts: Facts,
  handles: readonly Handle[],
  dialogIds: ReadonlyMap<Element, string>,
): GroupOf => {
  const boxes = new Map<Element | string, string>();
  const nameOf = (key: Element | string) => {
    const name = boxes.get(key) ?? `g${boxes.size + 1}`;
    boxes.set(key, name);
    return name;
  };
  const groups = new Map(
    handles.map((handle, index) => {
      const overlay = overlayOf(facts.overlays(), handle.spot.element);
      const dialog = overlay && dialogIds.get(overlay.element);
      if (dialog !== undefined) return [handle, dialog];
      const radio = handle.kind === 'radio' ? attributeOf(handle.spot.element, 'name') : null;
      const near = [handles[index - 1], handles[index + 1]];
      return [handle, nameOf(radio ? `radio ${radio}` : (sharedBox(handle, near) ?? handle.spot.element))];
    }),
  );
  return (handle) => groups.get(handle) ?? '';
};

const OPEN_KINDS: readonly Handle['kind'][] = ['other', 'link'];

/**
 * A question has two answers. Beside a clear yes the other one is the no, however it is worded: "I prefer full
 * price". In a request the same holds for the yes beside a clear no: "Check my size", in any language.
 */
export const inferAnswers = (
  handles: readonly Handle[],
  groupOf: GroupOf,
  isRequest: (group: string) => boolean,
): Handle[] => {
  const groups = Map.groupBy(handles, groupOf);
  return handles.map((handle) => {
    const group = groupOf(handle);
    const others = (groups.get(group) ?? []).filter((other) => other !== handle && other.kind !== 'close');
    const [other] = others;
    if (!other || others.length > 1 || !/\p{L}{2}/u.test(handle.name)) return handle;
    if (OPEN_KINDS.includes(handle.kind) && other.kind === 'accept') return { ...handle, kind: 'decline' };
    const leadsOn = handle.kind === 'next' || OPEN_KINDS.includes(handle.kind);
    return leadsOn && other.kind === 'decline' && isRequest(group) ? { ...handle, kind: 'accept' } : handle;
  });
};

/** The price in the control's own words, or on the line it is the only box of. */
const priceOf = (handle: Handle, entries: readonly Entry[], choiceOf: Facts['choiceOf']) => {
  const [named] = findAmounts(handle.name).slice(-1);
  if (named) return named.amount;
  if (!isTickable(handle)) return undefined;
  return entries.find((entry) => choiceOf(entry)?.spot === handle.spot)?.prices[0]?.amount;
};

const VAGUE = /^[^\p{L}]*(?:add|select|include|yes|choose|tick)?[^\p{L}]*$/iu;

/** "Add" beside "Fabric care cover ₹99" says nothing on its own, so the line speaks for it. */
const wordsOf = (handle: Handle, entries: readonly Entry[], choiceOf: Facts['choiceOf']): string => {
  if (!isTickable(handle) || !VAGUE.test(handle.name)) return handle.name;
  return entries.find((entry) => choiceOf(entry)?.spot === handle.spot)?.label || handle.name;
};

const isInView = ({ x, y, w, h }: Rect, view: { w: number; h: number }): boolean => {
  const across = Math.min(x + w, view.w) - Math.max(x, 0);
  const down = Math.min(y + h, view.h) - Math.max(y, 0);
  return across > 0 && down > 0 && across * down >= (w * h) / 2;
};

const ORDER: readonly Control['kind'][] = [
  'accept',
  'decline',
  'close',
  'pay',
  'checkbox',
  'radio',
  'next',
  'link',
  'other',
];

/** With hundreds of controls, the ones that answer or decide something are kept first. */
const keepMost = (handles: readonly Handle[]): readonly Handle[] => {
  if (handles.length <= LIST_LIMIT) return handles;
  const ranked = handles.toSorted((left, right) => ORDER.indexOf(left.kind) - ORDER.indexOf(right.kind));
  const kept = new Set(ranked.slice(0, LIST_LIMIT));
  return handles.filter((handle) => kept.has(handle));
};

/** The element whose size and colour a person reads: the one around the first words. */
const inkOf = ({ reading: { page } }: Facts, { words, shown }: Handle): Element => {
  const run = page.runs[words.from];
  return run && hasRun(words.element, run) ? run.parent : shown.element;
};

export interface ControlExtras {
  /** The words of the controls the shopper has changed during this journey. */
  readonly touched: ReadonlySet<string>;
  readonly dialogIds: ReadonlyMap<Element, string>;
}

export interface ReadControl {
  readonly control: Control;
  readonly handle: Handle;
}

export const readControls = (facts: Facts, { touched, dialogIds }: ControlExtras): ReadControl[] => {
  const { reading } = facts;
  const { look } = reading;
  const wanted = keepMost(facts.handles().filter(({ name }) => name !== ''));
  const groupOf = groupHandles(facts, wanted, dialogIds);
  const contrastOf = createContrast(look);
  const entries = facts.entries();
  const byHandle = new Map(wanted.map((handle) => [handle.spot, groupOf(handle)]));
  const requests = new Set(dialogIds.values());
  return inferAnswers(wanted, groupOf, (group) => requests.has(group)).map((handle, index) => {
    const { shown, spot, kind, checked } = handle;
    const id = `${reading.id}.c${index + 1}`;
    const inked = inkOf(facts, handle);
    const text = cut(wordsOf(handle, entries, facts.choiceOf), 300);
    const amount = priceOf(handle, entries, facts.choiceOf);
    const rect = look.rectOf(shown.element, shown.scene);
    reading.keep(id, spot.element);
    const control: Control = {
      id,
      text,
      kind,
      group: byHandle.get(spot) ?? '',
      ...(checked !== undefined && { checked }),
      ...(touched.has(text) && { touched: true }),
      ...(amount !== undefined && { amount }),
      rect,
      fontPx: Math.round((Number.parseFloat(look.styleOf(inked).fontSize) || 0) * 100) / 100,
      contrast: contrastOf(inked),
      inView: isInView(rect, look.view),
      origin: reading.originOf(spot.element, spot),
    };
    return { control, handle };
  });
};
