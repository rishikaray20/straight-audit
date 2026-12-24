// Follows one shopper through one page: looks before a press and after what it caused, without changing
// anything and without asking again and again.
import type { Rect } from '@straight-audit/core';
import { isElement } from '../page/dom.ts';
import { createMemory, type Memory } from '../privacy/memory.ts';
import { type Deed, readChange, readPress } from './deeds.ts';
import { createJournal, type Journal, type JournalOptions } from './journal.ts';
import { createWaiter, type Waiter } from './settle.ts';

type Win = Window & typeof globalThis;

export interface WatchOptions extends JournalOptions {
  readonly win: Win;
  /** Words to hide that were typed before this page, when the host still has them. */
  readonly typed?: Iterable<string>;
}

export interface Watcher {
  /** Looks now, and reports when something has changed. */
  readonly look: () => void;
  /** What a picture taken now must not show, including everything typed since the page was loaded. */
  readonly privateAreas: () => Rect[];
  /** The live element of the latest look, by the id it has there. */
  readonly elementOf: (id: string) => Element | null;
  readonly stop: () => void;
}

/** This document and those of the frames inside it that may be read. */
const documentsIn = (win: Win): Document[] => {
  const inner = Array.from({ length: win.length }, (_, index) => win[index] as Win | undefined);
  return [
    win.document,
    ...inner.flatMap((frame) => {
      try {
        return frame?.document ? documentsIn(frame) : [];
      } catch {
        return [];
      }
    }),
  ];
};

const hitBy = (event: Event): Element | null => {
  const [hit] = event.composedPath();
  return hit && 'nodeType' in hit && isElement(hit as Node) ? (hit as Element) : null;
};

interface Desk {
  readonly journal: Journal;
  readonly memory: Memory;
  readonly waiter: Waiter;
}

/** A space typed in a field is a letter, not a press. */
const isPress = (event: KeyboardEvent, hit: Element): boolean =>
  event.key === 'Enter' || (event.key === ' ' && !hit.matches('input, textarea, [contenteditable]'));

const listenTo = (place: EventTarget, { journal, memory, waiter }: Desk, signal: AbortSignal): void => {
  /** A form can be sent with the Enter key, without a press on any button. */
  let sentFrom: Element | null = null;
  const add = (deed: Deed | null) => {
    if (deed) journal.note(deed);
    waiter.wait();
  };
  const on = <E extends Event>(name: string, act: (event: E, hit: Element) => void) =>
    place.addEventListener(
      name,
      (event) => {
        const hit = hitBy(event);
        if (event.isTrusted && hit) act(event as E, hit);
      },
      { capture: true, passive: true, signal },
    );
  const remember = (name: string, keep: (field: Element) => void) =>
    place.addEventListener(name, (event) => isField(hitBy(event)) && keep(hitBy(event) as Element), {
      capture: true,
      passive: true,
      signal,
    });

  // A field can be filled by the browser or by a script, so these count whoever caused them.
  remember('input', memory.note);
  remember('change', memory.settle);
  remember('focusout', memory.settle);
  // The page as the shopper saw it when deciding, before a press changes it.
  on('pointerdown', () => journal.look());
  on<KeyboardEvent>('keydown', (event, hit) => {
    if (isPress(event, hit)) journal.look();
    if (event.key === 'Enter') sentFrom = hit;
    const dialog = event.key === 'Escape' ? journal.openDialog() : null;
    if (dialog) add({ did: 'dismiss', element: dialog });
  });
  on<MouseEvent>('click', ({ detail }, hit) => {
    sentFrom = null;
    const press = readPress(hit);
    add(press && { ...press, again: detail > 1 });
  });
  on('change', (_, hit) => add(readChange(hit)));
  on<SubmitEvent>('submit', (event, form) => {
    const byKey = sentFrom !== null && form.contains(sentFrom);
    sentFrom = null;
    add(byKey ? { did: 'click', element: event.submitter ?? form } : null);
  });
};

const isField = (element: Element | null): boolean =>
  element?.matches('input, select, textarea, [contenteditable]') ?? false;

interface PageMove extends Event {
  readonly navigationType?: string | null;
  readonly userInitiated?: boolean;
}

/** Single-page shops change the address without loading anything. */
const followMoves = (win: Win, { journal, waiter }: Desk, signal: AbortSignal): void => {
  const moves = (win as { navigation?: EventTarget }).navigation;
  const listen = (event: Event) => {
    const { navigationType, userInitiated } = event as PageMove;
    if (navigationType === 'traverse' && userInitiated) journal.tell('back');
  };
  moves?.addEventListener('navigate', listen, { signal });
  moves?.addEventListener('currententrychange', () => waiter.wait(), { signal });
};

/** How the shopper came to this page, unless a press on the page before it already says so. */
const tellArrival = (win: Win, journal: Journal, wasPressed: boolean): void => {
  const [entry] = win.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const { referrer } = win.document;
  if (entry?.type === 'back_forward') journal.tell('back');
  else if (!wasPressed && !(URL.canParse(referrer) && new URL(referrer).origin === win.location.origin))
    journal.tell('navigate');
};

export const watch = (options: WatchOptions): Watcher => {
  const { win } = options;
  const { document: doc } = win;
  const { signal, abort } = control();
  const memory = createMemory(options.typed);
  const journal = createJournal(doc, options, memory);
  const heard = new WeakSet<Document>([doc]);

  const listenInside = () => {
    for (const inner of documentsIn(win)) if (!heard.has(inner)) listenTo(inner, desk, signal);
    for (const inner of documentsIn(win)) heard.add(inner);
  };
  const look = () => {
    journal.look();
    listenInside();
  };
  const settle = () => {
    journal.settle();
    listenInside();
  };
  const waiter = createWaiter(win, () => documentsIn(win), settle);
  const desk: Desk = { journal: { ...journal, look }, memory, waiter };

  listenTo(win, desk, signal);
  followMoves(win, desk, signal);
  tellArrival(win, journal, (options.actions ?? []).length > 0);
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', waiter.wait, { once: true, signal });
  else waiter.wait();
  win.addEventListener('load', waiter.wait, { once: true, signal });
  // The browser can bring a page back as it was left, without loading it.
  win.addEventListener(
    'pageshow',
    ({ persisted }) => {
      if (!persisted) return;
      journal.tell('back');
      waiter.wait();
    },
    { signal },
  );

  const stop = () => {
    abort();
    waiter.stop();
  };
  return { look, privateAreas: journal.privateAreas, elementOf: journal.elementOf, stop };
};

const control = () => {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
};
