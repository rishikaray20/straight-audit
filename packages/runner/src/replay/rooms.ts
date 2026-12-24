// Which frames of a page may be read, and where each one lies.
import type { Frame, Page } from 'playwright';
import type { FrameRoom, Place, Prepared } from '../page/api.ts';
import { isListed } from './hosts.ts';

export interface Room {
  readonly frame: Frame;
  /** Null for the page itself. */
  readonly room: FrameRoom | null;
  /** The frames around it, for the debugging protocol. */
  readonly way: readonly Place[];
}
/** Frames to read on their own, and frames to look for a control in, the nearest to the shopper first. */
export interface Rooms {
  readonly read: readonly Room[];
  readonly search: readonly Frame[];
}

const roomOf = async (frame: Frame): Promise<FrameRoom | null> => {
  try {
    const element = await frame.frameElement();
    return await element.evaluate((own) =>
      (globalThis as unknown as Prepared).straightAuditRunner.roomOf(own as Element),
    );
  } catch {
    // It was taken away while it was looked at.
    return null;
  }
};

const within = (room: FrameRoom, around: FrameRoom | null): FrameRoom => {
  if (around === null) return room;
  const { rect, port } = room;
  const by = around.port ?? around.rect;
  return {
    ...{ ...room, over: null },
    rect: { ...rect, x: rect.x + by.x, y: rect.y + by.y },
    port: port && around.port && { x: port.x + by.x, y: port.y + by.y },
  };
};

const collect = async (parent: Room, hosts: readonly string[]): Promise<(Room & { room: FrameRoom })[]> => {
  const found = await Promise.all(
    parent.frame.childFrames().map(async (frame) => {
      const own = await roomOf(frame);
      if (!own?.isShown || !(own.isOpen || isListed(hosts, frame.url()))) return [];
      const room = { frame, room: within(own, parent.room), way: [...parent.way, own.place] };
      return [room, ...(await collect(room, hosts))];
    }),
  );
  return found.flat();
};

export const roomsIn = async (page: Page, hosts: readonly string[]): Promise<Rooms> => {
  const main: Room = { frame: page.mainFrame(), room: null, way: [] };
  if (page.mainFrame().childFrames().length === 0) return { read: [main], search: [main.frame] };
  const inside = await collect(main, hosts);
  const inFront = inside.filter(({ room }) => room.over !== null);
  const beside = inside.filter(({ room }) => room.over === null);
  return {
    read: [main, ...inside.filter(({ room }) => !room.isOpen)],
    search: [...inFront, main, ...beside].map(({ frame }) => frame),
  };
};
