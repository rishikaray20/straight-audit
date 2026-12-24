// Reads the page and the frames that may be read as one observation, and asks about each part of it.
import { type Observation, type Origin, observation, type Rect } from '@straight-audit/core';
import type { Page } from 'playwright';
import type { LookInput } from '../page/api.ts';
import { ASK } from './ask.ts';
import { hideTyped } from './guest.ts';
import { type FrameSeen, mergeFrames } from './merge.ts';
import type { Asked } from './origins.ts';
import { partsOf, type Witness } from './origins.ts';
import type { Room, Rooms } from './rooms.ts';

/** What was seen, and for each part the frame it is in and its id there. */
export interface Look {
  readonly seen: Observation;
  readonly parts: readonly { readonly id: string; readonly room: Room; readonly inner: string }[];
}

const lookAt = async ({ frame }: Room, input: LookInput): Promise<Observation> =>
  observation.parse(await frame.evaluate(ASK.look, input));

export const readRooms = async ({ read: [main, ...inside] }: Rooms, input: LookInput): Promise<Look> => {
  if (!main) throw new Error('there is no page to read');
  const outer = await lookAt(main, input);
  const frames = await Promise.all(
    inside.map(async (room): Promise<(FrameSeen & { from: Room }) | null> => {
      const seen = await lookAt(room, { ...input, actions: [] }).catch(() => null);
      return seen && room.room ? { seen, room: room.room, from: room } : null;
    }),
  );
  const readable = frames.filter((frame) => frame !== null);
  const { observation: seen, renamed } = mergeFrames(outer, readable);
  const inFrames = renamed.flatMap((names, index) => {
    const from = readable[index]?.from;
    return from ? [...names].map(([inner, id]) => ({ id, inner, room: from })) : [];
  });
  const taken = new Set(inFrames.map(({ id }) => id));
  const own = partsOf(seen).filter(({ id }) => !taken.has(id));
  return { seen, parts: [...own.map(({ id }) => ({ id, inner: id, room: main })), ...inFrames] };
};

const askRooms = async (look: Look, ask: Witness['ask']): Promise<ReadonlyMap<string, Origin>> => {
  const byRoom = [...Map.groupBy(look.parts, ({ room }) => room)];
  const asked = await Promise.all(
    byRoom.map(async ([room, parts]) => {
      const standing = await room.frame.evaluate(
        ASK.standingOf,
        parts.map(({ inner }) => inner),
      );
      return parts.flatMap(({ id }, index): Asked[] => {
        const own = standing[index];
        return own ? [{ id, way: [...room.way, ...own.way], page: own.page }] : [];
      });
    }),
  );
  return ask(asked.flat());
};

const hideIn = (origin: Origin, typed: readonly string[]): Origin =>
  origin.from === 'script'
    ? {
        ...origin,
        chain: origin.chain.map(({ url, name, library }) => ({
          url: hideTyped(url, typed),
          name: hideTyped(name, typed),
          library,
        })),
      }
    : origin;

const MARGIN = 4;

/** What the page around a frame would paint over because it cannot read the frame. */
const coverOf = ({ x, y, w, h }: Rect, view: { w: number; h: number }): Rect => {
  const left = Math.max(0, x - MARGIN);
  const top = Math.max(0, y - MARGIN);
  const right = Math.min(view.w, x + w + MARGIN);
  const bottom = Math.min(view.h, y + h + MARGIN);
  return { x: left, y: top, w: right - left, h: bottom - top };
};
const isAt = (left: Rect, right: Rect) =>
  left.x === right.x && left.y === right.y && left.w === right.w && left.h === right.h;

/** A frame that was read has its own private areas. Anything not recognised exactly stays painted out whole. */
export const measureRooms = async (page: Page, { read }: Rooms, typed: readonly string[]): Promise<Rect[]> => {
  const view = page.viewportSize() ?? { width: 0, height: 0 };
  const measured = await Promise.all(
    read.map(async ({ frame, room }) => {
      const at = room ? room.port : { x: 0, y: 0 };
      // Nobody can say where its places are on the screen, so the page around it keeps it covered whole.
      if (at === null) return { cover: null, areas: [] };
      const areas = await frame.evaluate(ASK.areas, typed);
      return {
        cover: room && coverOf(room.rect, { w: view.width, h: view.height }),
        areas: areas.map((area) => ({ ...area, x: area.x + at.x, y: area.y + at.y })),
      };
    }),
  );
  const covers = measured.flatMap(({ cover }) => cover ?? []);
  const [outer, ...inner] = measured.map(({ areas }) => areas);
  return [...(outer ?? []).filter((area) => !covers.some((cover) => isAt(cover, area))), ...inner.flat()];
};

/** The browser's own memory of who made each part, without anything the guest typed. */
export const originsIn = async (
  look: Look,
  typed: readonly string[],
  { ask }: Witness,
): Promise<ReadonlyMap<string, Origin>> => {
  const origins = await askRooms(look, ask);
  return new Map([...origins].map(([id, origin]) => [id, hideIn(origin, typed)] as const));
};
