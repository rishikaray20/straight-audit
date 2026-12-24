// A checkout can run in a frame that reports for itself. Its look and the look at the page around it are one
// step for the shopper, so they become one observation, with every place counted from the same corner.
import { type FrameNote, LIST_LIMIT, type Observation, type Rect, THRESHOLDS } from '@straight-audit/core';
import type { View } from './state.ts';

type Shift = (rect: Rect) => Rect;
type Rename = (id: string) => string;

const shiftBy =
  ({ x, y }: Rect): Shift =>
  (rect) => ({ ...rect, x: rect.x + x, y: rect.y + y });

const isUnder =
  ({ x, y, w, h }: Rect) =>
  ({ rect }: { readonly rect: Rect }) => {
    const across = rect.x + rect.w / 2;
    const down = rect.y + rect.h / 2;
    return across > x && across < x + w && down > y && down < y + h;
  };

const numberOf = (id: string) => Number(id.slice(id.lastIndexOf('.') + 2));
const lastNumber = (parts: readonly { readonly id: string }[]) =>
  parts.reduce((most, { id }) => Math.max(most, numberOf(id)), 0);

/** Goes on counting where the page around the frame stopped. */
const renamer = (outer: Observation, inner: Observation): Rename => {
  const names = new Map<string, string>();
  for (const key of ['rows', 'controls', 'timers', 'claims', 'dialogs', 'items', 'fields', 'notices'] as const) {
    const from = lastNumber(outer[key]);
    inner[key].forEach(({ id }, index) => {
      const letter = id.charAt(id.lastIndexOf('.') + 1);
      names.set(id, `${outer.id}.${letter}${from + index + 1}`);
    });
  }
  return (id) => names.get(id) ?? id;
};

const join = <T extends { readonly id: string }>(outer: readonly T[], inner: readonly T[], change: (part: T) => T) =>
  [...outer, ...inner.map(change)].slice(0, LIST_LIMIT);

/** The frame lies over what is behind it, so a shopper cannot see that part of the page. */
const uncovered = (page: Observation, { rect }: FrameNote): Observation => {
  const isHidden = isUnder(rect);
  return {
    ...page,
    rows: page.rows.filter((row) => !isHidden(row)),
    controls: page.controls.filter((control) => !isHidden(control)),
  };
};

const mergeOne = (page: Observation, note: FrameNote, { frame, observation: inner }: View): Observation => {
  const outer = uncovered(page, note);
  const shift = shiftBy(note.rect);
  const rename = renamer(outer, inner);
  const dialogs = new Set(inner.dialogs.map(({ id }) => id));
  const own = (group: string) => (dialogs.has(group) ? rename(group) : `f${frame}:${group}`.slice(0, 40));
  const isStep = note.covers >= THRESHOLDS.frameShare && inner.stage !== 'other';
  const named = <T extends { readonly id: string }>(part: T): T => ({ ...part, id: rename(part.id) });
  const placed = <T extends { readonly id: string; readonly rect: Rect }>(part: T): T => ({
    ...named(part),
    rect: shift(part.rect),
  });
  const offer = outer.offer ?? inner.offer;
  return {
    ...outer,
    stage: isStep ? inner.stage : outer.stage,
    ...(offer && { offer }),
    rows: join(outer.rows, inner.rows, (row) => ({ ...placed(row), group: own(row.group) })),
    controls: join(outer.controls, inner.controls, (control) => ({ ...placed(control), group: own(control.group) })),
    dialogs: join(outer.dialogs, inner.dialogs, (dialog) => ({
      ...placed(dialog),
      controls: dialog.controls.map(rename),
    })),
    timers: join(outer.timers, inner.timers, named),
    claims: join(outer.claims, inner.claims, named),
    items: join(outer.items, inner.items, named),
    fields: join(outer.fields, inner.fields, named),
    notices: join(outer.notices, inner.notices, named),
    frames: [
      ...outer.frames.map((other) => (other === note ? { ...note, readable: true } : other)),
      ...inner.frames.map((deeper) => ({ ...deeper, rect: shift(deeper.rect) })),
    ].slice(0, LIST_LIMIT),
    ran: outer.ran.filter((collector) => inner.ran.includes(collector)),
  };
};

const noteFor = ({ frames }: Observation, { origin }: View): FrameNote | undefined =>
  frames
    .filter((note) => note.origin === origin && !note.readable)
    .toSorted((left, right) => right.covers - left.covers)[0];

/** The page with the look of each frame put in its place. A frame the page no longer shows is left out. */
export const mergeViews = (all: readonly View[]): Observation | null => {
  const page = all.find(({ frame }) => frame === 0);
  if (!page) return null;
  let merged = page.observation;
  let waiting = all.filter(({ frame }) => frame !== 0);
  // A frame can hold another one, which has its place only once the one around it is in.
  for (let found = true; found; ) {
    const next = waiting.find((view) => noteFor(merged, view));
    const note = next && noteFor(merged, next);
    found = note !== undefined;
    if (next && note) {
      merged = mergeOne(merged, note, next);
      waiting = waiting.filter((view) => view !== next);
    }
  }
  return merged;
};
