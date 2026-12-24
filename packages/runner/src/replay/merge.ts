// A checkout can run in a frame of another host. Each frame is read on its own, and this puts what was read in
// the frame into the observation of the page around it, with ids and places that fit there.
import {
  COLLECTORS,
  type FrameNote,
  LIST_LIMIT,
  type Observation,
  type Rect,
  shareOfWindow,
} from '@straight-audit/core';
import type { FrameRoom } from '../page/api.ts';

type ListName = 'rows' | 'controls' | 'timers' | 'claims' | 'dialogs' | 'items' | 'fields' | 'notices';
const LISTS: readonly ListName[] = ['rows', 'controls', 'timers', 'claims', 'dialogs', 'items', 'fields', 'notices'];

export interface FrameSeen {
  readonly room: FrameRoom;
  readonly seen: Observation;
}
export interface Merged {
  readonly observation: Observation;
  /** For each frame, the new id of each part that was read in it. */
  readonly renamed: readonly ReadonlyMap<string, string>[];
}

const numberOf = (id: string) => Number(/\d+$/.exec(id)?.[0] ?? 0);
const partsOf = (seen: Observation, list: ListName) => seen[list] as readonly { readonly id: string }[];

/** Numbers go on after the ones the page around it has used. */
const renameFor = (outer: Observation, inner: Observation): ReadonlyMap<string, string> =>
  new Map(
    LISTS.flatMap((list) => {
      const used = Math.max(0, ...partsOf(outer, list).map(({ id }) => numberOf(id)));
      return partsOf(inner, list).map(
        ({ id }) => [id, id.replace(/\d+$/, (number) => String(used + Number(number)))] as const,
      );
    }),
  );

const moved = ({ x, y, w, h }: Rect, to: Pick<Rect, 'x' | 'y'>): Rect => ({ x: x + to.x, y: y + to.y, w, h });

/** The note of this frame in the page around it. A border lies between the two rectangles. */
const isSame = ({ rect }: FrameNote, { rect: inside }: FrameRoom) =>
  inside.x >= rect.x &&
  inside.y >= rect.y &&
  inside.x + inside.w <= rect.x + rect.w + 1 &&
  inside.y + inside.h <= rect.y + rect.h + 1 &&
  inside.w * inside.h >= 0.8 * rect.w * rect.h;

type Parts = Pick<Observation, ListName>;

const placed = (seen: Observation, room: FrameRoom, names: ReadonlyMap<string, string>, mark: string): Parts => {
  const own = <T extends { readonly id: string }>(parts: readonly T[]): T[] =>
    parts.map((part) => ({ ...part, id: names.get(part.id) ?? part.id }));
  const inRoom = <T extends { readonly id: string; readonly rect: Rect }>(parts: readonly T[]): T[] =>
    own(parts).map((part) => ({ ...part, rect: moved(part.rect, room.port ?? room.rect) }));
  // A group is a dialog's id, or a name that another frame may have used too.
  const group = (name: string) => names.get(name) ?? `${mark}${name}`.slice(0, 40);
  return {
    rows: inRoom(seen.rows).map((row) => ({ ...row, group: group(row.group) })),
    controls: inRoom(seen.controls).map((control) => ({ ...control, group: group(control.group) })),
    dialogs: inRoom(seen.dialogs).map((dialog) => ({
      ...dialog,
      controls: dialog.controls.map((id) => names.get(id) ?? id),
    })),
    timers: own(seen.timers),
    claims: own(seen.claims),
    items: own(seen.items),
    fields: own(seen.fields),
    notices: own(seen.notices),
  };
};

/** A window laid over the page hides what is behind it, so only what stands in that window is kept. */
const inFront = (outer: Observation, { over }: FrameRoom): Observation => {
  if (over === null) return outer;
  const { offer: _, ...rest } = outer;
  const kept = <T extends { readonly id: string }>(parts: readonly T[]) => parts.filter(({ id }) => over.includes(id));
  return {
    ...rest,
    rows: kept(outer.rows),
    controls: kept(outer.controls),
    timers: kept(outer.timers),
    claims: kept(outer.claims),
    // The window itself is where the shopper is, and not a request.
    dialogs: [],
    items: kept(outer.items),
    fields: kept(outer.fields),
    notices: kept(outer.notices),
  };
};

const putIn = (behind: Observation, { room, seen }: FrameSeen, mark: string) => {
  const outer = inFront(behind, room);
  const names = renameFor(outer, seen);
  const inner = placed(seen, room, names, mark);
  const join = <T>(left: readonly T[], right: readonly T[]): T[] => [...left, ...right].slice(0, LIST_LIMIT);
  const isHere = room.over !== null;
  const observation: Observation = {
    ...outer,
    ...(isHere && { title: seen.title, stage: seen.stage }),
    ...(isHere && seen.offer && { offer: seen.offer }),
    rows: join(outer.rows, inner.rows),
    controls: join(outer.controls, inner.controls),
    timers: join(outer.timers, inner.timers),
    claims: join(outer.claims, inner.claims),
    dialogs: join(outer.dialogs, inner.dialogs),
    items: join(outer.items, inner.items),
    fields: join(outer.fields, inner.fields),
    notices: join(outer.notices, inner.notices),
    frames: join(
      outer.frames.map((note) => (isSame(note, room) ? { ...note, readable: true } : note)),
      seen.frames.map((note) => {
        const rect = moved(note.rect, room.port ?? room.rect);
        return { ...note, rect, covers: shareOfWindow(rect, outer.viewport) };
      }),
    ),
    // Something counts as looked for only when it was looked for everywhere.
    ran: COLLECTORS.filter((collector) => outer.ran.includes(collector) && seen.ran.includes(collector)),
  };
  return { observation, names };
};

export const mergeFrames = (outer: Observation, inner: readonly FrameSeen[]): Merged =>
  inner.reduce<Merged>(
    ({ observation, renamed }, frame, index) => {
      const next = putIn(observation, frame, `f${index + 1} `);
      return { observation: next.observation, renamed: [...renamed, next.names] };
    },
    { observation: outer, renamed: [] },
  );
