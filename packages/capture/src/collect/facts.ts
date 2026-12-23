// What the collectors share, worked out once and only when one of them asks.

import { asksHowMany } from '../page/asks.ts';
import { attributeOf, closest, encloses, parentOf, tagOf } from '../page/dom.ts';
import type { Names } from '../page/names.ts';
import type { Spot } from '../page/walk.ts';
import { type Bills, sortBills } from './bills.ts';
import { type Entry, readEntries } from './entries.ts';
import { type Handle, isTickable, namesFor, readHandles } from './handles.ts';
import { addsToBag, removes } from './kinds.ts';
import { type Overlay, overlayOf, readOverlays } from './overlays.ts';
import type { Reading } from './reading.ts';
import { readTokens } from './units.ts';

export interface Facts {
  readonly reading: Reading;
  readonly names: Names;
  readonly handles: () => readonly Handle[];
  readonly overlays: () => readonly Overlay[];
  readonly entries: () => readonly Entry[];
  readonly bills: () => Bills;
  readonly isBagLine: (entry: Entry) => boolean;
  /** The box to tick for this price, when the line is an offer to take or leave. */
  readonly choiceOf: (entry: Entry) => Handle | undefined;
  readonly quantityFields: (entry: Entry) => readonly Spot[];
}

const lazy = <T>(work: () => T): (() => T) => {
  let kept: { readonly value: T } | undefined;
  return () => {
    kept ??= { value: work() };
    return kept.value;
  };
};

const memo = <K extends object, V>(work: (key: K) => V): ((key: K) => V) => {
  const kept = new Map<K, { readonly value: V }>();
  return (key) => {
    const old = kept.get(key) ?? { value: work(key) };
    kept.set(key, old);
    return old.value;
  };
};

const ELSEWHERE = 'header, footer, nav, [role="banner"], [role="contentinfo"], [role="navigation"]';
const SUGGESTED =
  /\b(?:you may also|you might also|also (?:like|bought|viewed)|recommended|similar|related|frequently bought|recently viewed|best ?sellers?|trending|more from|complete the look|pairs well)\b/iu;

/** Where in a list in reading order the things after a run begin. */
const firstFrom = (things: readonly { readonly spot: Spot }[], run: number): number => {
  let low = 0;
  let high = things.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((things[middle]?.spot.from ?? 0) < run) low = middle + 1;
    else high = middle;
  }
  return low;
};

/** Things on the page are in reading order, so the ones inside an element lie next to each other. */
const insideCard = <T extends { readonly spot: Spot }>(things: readonly T[], entry: Entry): T[] => {
  const indexes = [...entry.words, ...entry.prices, ...entry.struck].map(({ run }) => run.index);
  const first = Math.min(...indexes);
  const last = Math.max(...indexes) + 1;
  const inside: T[] = [];
  for (let at = firstFrom(things, first); at < things.length; at += 1) {
    const thing = things[at];
    if (!thing || thing.spot.from > last) break;
    if (encloses(entry.card, thing.spot.element)) inside.push(thing);
  }
  return inside;
};

/** The part of the page under a heading such as "You may also like". */
const readSuggestions = (reading: Reading, names: Names): Element[] =>
  reading.page.spots.heading
    .filter((heading) => SUGGESTED.test(names.textIn(heading)))
    .flatMap(({ element }) => {
      const near = parentOf(element);
      const around = near && near.childElementCount < 2 ? parentOf(near) : near;
      return around && !/^(?:body|main)$/.test(tagOf(around)) ? [around] : [];
    });

export const createFacts = (reading: Reading): Facts => {
  const names = namesFor(reading);
  const handles = lazy(() => readHandles(reading, names));
  const overlays = lazy(() => readOverlays(reading));
  const entries = lazy(() => readEntries(reading, readTokens(reading)));
  const pressable = memo((entry: Entry) => insideCard(handles(), entry));
  const fields = lazy(() =>
    [...reading.page.spots.input, ...reading.page.spots.field]
      .filter((spot) => asksHowMany(spot.element))
      .map((spot) => ({ spot }))
      .sort((left, right) => left.spot.at - right.spot.at),
  );

  const suggestions = lazy(() => readSuggestions(reading, names));

  const quantityFields = (entry: Entry) => insideCard(fields(), entry).map(({ spot }) => spot);
  const choiceOf = memo((entry: Entry): Handle | undefined => {
    const near = pressable(entry).filter(isTickable);
    if (near.length === 0) return undefined;
    const label = closest(entry.prices[0]?.element ?? entry.box, 'label, [role="radio"], [role="checkbox"]');
    const around = near.filter(({ spot, shown }) => shown.element === label || spot.element === label);
    const [only, ...others] = around.length > 0 ? around : near;
    return others.length === 0 && !isBagLine(entry) ? only : undefined;
  });
  const isBagLine = memo((entry: Entry): boolean => {
    const near = pressable(entry);
    if (near.some(({ name }) => addsToBag(name)) || tagOf(entry.card) === 'body') return false;
    return near.some(({ name }) => removes(name)) || quantityFields(entry).length > 0 || hasStepper(near);
  });
  const isElsewhere = (entry: Entry): boolean => {
    if (closest(entry.box, ELSEWHERE)) return true;
    const overlay = overlayOf(overlays(), entry.box);
    if (overlay && !overlay.isStep) return true;
    if (isBagLine(entry)) return false;
    return (
      pressable(entry).some(({ name }) => addsToBag(name)) || suggestions().some((part) => encloses(part, entry.box))
    );
  };
  const bills = lazy(() =>
    sortBills(entries(), { isBagLine, isElsewhere, isTaken: (entry) => choiceOf(entry)?.checked }),
  );
  return { reading, names, handles, overlays, entries, bills, isBagLine, choiceOf, quantityFields };
};

/** A minus and a plus around a number. */
const hasStepper = (near: readonly Handle[]): boolean => {
  const says = (words: RegExp) =>
    near.some(({ name, spot }) => words.test(name) || words.test(attributeOf(spot.element, 'aria-label') ?? ''));
  return says(/^[-\u2212\u2013]$|\bdecrease\b|\breduce\b/iu) && says(/^\+$|\bincrease\b|\badd one\b/iu);
};
