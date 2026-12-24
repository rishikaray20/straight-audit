// The runner's own part of a page: it waits, reads and refuses, and never presses anything.
import type { Collector, Described, Helper, LookInput } from './api.ts';
import { watchChanges } from './changes.ts';
import { closedPartOf, type Known, pressableAt, tellOf, watchClosedParts } from './controls.ts';
import { installGuard } from './guard.ts';
import { roomOf, standingOf } from './places.ts';

type Seen = ReturnType<Collector['snapshot']>;
type Win = Window & typeof globalThis & { readonly straightAudit: Collector };

const isHidden = (element: Element) =>
  !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || element.clientWidth <= 1;

/** What the last look saw of an element, asked by the element itself. */
const lookedUp = (elementOf: (id: string) => Element | null, last: () => Seen | null) => {
  const holding = <T extends { readonly id: string }>(parts: readonly T[] | undefined, element: Element) =>
    parts?.find(({ id }) => elementOf(id)?.contains(element));
  const controlAt = (hit: Element) => {
    const element = pressableAt(hit);
    return last()?.controls.find(({ id }) => {
      const known = elementOf(id);
      return known === element || known === hit;
    });
  };
  return {
    controlAt,
    knownOf: (hit: Element): Known => ({
      kind: controlAt(hit)?.kind ?? '',
      isAtPayment: last()?.stage === 'payment',
    }),
    around: (hit: Element): string | null =>
      holding(last()?.dialogs, hit)?.text ??
      holding(last()?.items, hit)?.title ??
      holding(last()?.rows, hit)?.label ??
      null,
    parts(): ReadonlyMap<string, Element> {
      const lists = Object.values(last() ?? {}).filter(Array.isArray) as { id?: string }[][];
      return new Map(
        lists.flat().flatMap(({ id }) => {
          const element = typeof id === 'string' ? elementOf(id) : null;
          return element && id ? [[id, element] as const] : [];
        }),
      );
    },
  };
};

const createHelper = (win: Win): Helper => {
  watchClosedParts(win);
  let seen: Seen | null = null;
  const elementOf = (id: string) => win.straightAudit.elementOf(id);
  const { controlAt, knownOf, around, parts } = lookedUp(elementOf, () => seen);

  const describe = (hit: Element): Described => ({
    ...tellOf(hit, knownOf(hit)),
    recorded: controlAt(hit)?.text ?? '',
    around: around(hit),
    isBehindLabel: hit instanceof HTMLInputElement && (hit.labels?.length ?? 0) > 0 && isHidden(hit),
  });

  return {
    ...watchChanges(win),
    ...installGuard(win, knownOf),
    look(input: LookInput) {
      seen = win.straightAudit.snapshot({ ...input, host: 'runner' });
      return seen;
    },
    describe,
    standingOf: (ids) =>
      ids.map((id) => {
        const element = elementOf(id);
        return element ? standingOf(element) : null;
      }),
    roomOf: (frame) => roomOf(frame, parts()),
    areas: (typed) => win.straightAudit.privateAreas(typed, closedPartOf),
  };
};

if (!('straightAuditRunner' in globalThis)) {
  Object.defineProperty(globalThis, 'straightAuditRunner', { value: Object.freeze(createHelper(window as Win)) });
}
