// Keeps the last view and what the shopper has done since, and reports a new view only when it differs.
import { OBSERVATION_LIMIT, type Observation, type Rect, type ShopperAction, type Target } from '@straight-audit/core';
import type { Attribution } from '../attribution/index.ts';
import { encloses } from '../page/dom.ts';
import { clean, cut } from '../page/text.ts';
import { walkPage } from '../page/walk.ts';
import { privateAreas } from '../privacy/areas.ts';
import { createPrivacy } from '../privacy/mask.ts';
import type { Memory } from '../privacy/memory.ts';
import { type SnapshotInput, takeSnapshot } from '../snapshot.ts';
import { sameView } from '../view.ts';
import { type Deed, isDismissal } from './deeds.ts';
import { describeTarget } from './target.ts';

export interface JournalOptions extends Pick<SnapshotInput, 'host' | 'visit' | 'attributionIn' | 'shadowOf'> {
  readonly attribution: Attribution;
  /** The number the next observation gets. */
  readonly seq: number;
  /** The last one that was stored, so that a page that is loaded again unchanged is not stored twice. */
  readonly last?: Observation | undefined;
  /** What was done on the page before this one, after its last observation. */
  readonly actions?: readonly ShopperAction[];
  /** The words of controls that were changed on earlier pages. */
  readonly touched?: Iterable<string>;
  readonly report: (observation: Observation) => void;
  /** Told at once, because the page may be gone before the next observation. */
  readonly onAction?: (action: ShopperAction) => void;
  readonly now?: () => string;
}

export interface Journal {
  readonly look: () => void;
  /** Looks once the page is quiet. A request that is open then, after it was sent away, has come back. */
  readonly settle: () => void;
  readonly note: (deed: Deed) => void;
  /** For something that is not done to an element, such as going back. */
  readonly tell: (did: 'navigate' | 'back') => void;
  readonly elementOf: (id: string) => Element | null;
  /** The request that is open now, if there is one. */
  readonly openDialog: () => Element | null;
  readonly privateAreas: () => Rect[];
}

const NOWHERE: Target = { role: '', name: '', text: '', css: '' };
const isAnswer = (did: Deed['did']) => did === 'choose' || did === 'untick';

type Entry = Omit<ShopperAction, 'id' | 'at'>;

const hasReturned = ({ actions, dialogs }: Observation): boolean =>
  dialogs.length > 0 && actions.some(({ did }) => did === 'dismiss');

/** Looks, counts and reports. What was done waits here until there is a new view to put it in. */
const createLooker = (doc: Document, options: JournalOptions, memory: Memory) => {
  const { host, visit, attribution, attributionIn, shadowOf, report, onAction } = options;
  const now = options.now ?? (() => new Date().toISOString());
  const touched = new Set(options.touched);
  let { seq, last } = options;
  let pending = [...(options.actions ?? [])];
  let current: Observation | undefined;
  let kept = new Map<string, Element>();

  const see = (isKnown: (last: Observation, current: Observation) => boolean) => {
    if (seq >= OBSERVATION_LIMIT) return;
    kept = new Map();
    current = takeSnapshot({
      ...{ doc, attribution, host, visit, seq, touched, actions: pending, typed: memory.values(), at: now() },
      ...(attributionIn && { attributionIn }),
      ...(shadowOf && { shadowOf }),
      keep: (id, element) => kept.set(id, element),
    });
    if (last && isKnown(last, current)) return;
    last = current;
    seq += 1;
    pending = [];
    report(current);
  };
  const look = () => see(sameView);
  // Not on a press: a request that is still closing would count as a new one.
  const settle = () => see((before, now) => sameView(before, now) && !hasReturned(now));
  const add = (entry: Entry) => {
    const action = { id: `o${seq + 1}.a${pending.length + 1}`, at: now(), ...entry };
    pending.push(action);
    onAction?.(action);
  };
  const elementOf = (id: string) => kept.get(id) ?? null;
  return { look, settle, add, elementOf, touch: (words: string) => touched.add(words), seen: () => current };
};

export const createJournal = (doc: Document, options: JournalOptions, memory: Memory): Journal => {
  const { look, settle, add, elementOf, touch, seen } = createLooker(doc, options, memory);

  const holding = <T extends { readonly id: string }>(things: readonly T[] | undefined, element: Element) =>
    things?.find(({ id }) => {
      const around = elementOf(id);
      return around !== null && encloses(around, element);
    });

  /** An option can be a saved address. One private word in it, and none of it is told. */
  const publicPart = (chose: string | undefined) => {
    if (chose === undefined) return undefined;
    const { scrub } = createPrivacy(walkPage(doc, options.shadowOf), memory.values());
    return scrub(chose) === chose ? chose : undefined;
  };

  const note = ({ did, element, chose, again }: Deed) => {
    const target = describeTarget(doc, element, memory.values(), options.shadowOf);
    const words = seen()?.controls.find(({ id }) => elementOf(id) === element)?.text ?? target.name;
    if (isAnswer(did)) touch(words);
    const dialog = holding(seen()?.dialogs, element);
    const line = holding(seen()?.items, element)?.title ?? holding(seen()?.rows, element)?.label;
    const about = publicPart(chose) ?? dialog?.text ?? line;
    const isRefusal = dialog !== undefined && did === 'click' && isDismissal(words);
    // Two quick presses on "No" are one refusal. More refusals than requests would mean that one was missed.
    if (isRefusal && again) return;
    add({
      did: isRefusal ? 'dismiss' : did,
      target,
      ...(about && { about: cut(clean(about), 300) }),
    });
  };

  return {
    look,
    settle,
    note,
    tell: (did) => add({ did, target: NOWHERE }),
    elementOf,
    openDialog: () => elementOf(seen()?.dialogs.at(-1)?.id ?? ''),
    privateAreas: () => privateAreas(doc, memory.values(), options.shadowOf),
  };
};
