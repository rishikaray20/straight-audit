// Where a recording is kept while it grows, and where finished audits stand. Whatever is read is checked
// against the contract again: a database can be edited, and an older version may have written it.
import {
  type Observation,
  observation,
  type PackData,
  packData,
  type Schema,
  type Shot,
  type ShotRef,
  shotRef,
  text,
} from '@straight-audit/core';
import { type Book, type Cover, cover, MOST_BOOKS } from './book.ts';
import type { Tables } from './database.ts';

export interface Shelf {
  readonly keepStep: (journey: string, seq: number, seen: Observation) => Promise<void>;
  readonly keepShot: (journey: string, seq: number, shot: ShotRef, webp: string) => Promise<void>;
  readonly steps: (journey: string) => Promise<Observation[]>;
  readonly shots: (journey: string) => Promise<Shot[]>;
  /** Throws away what was recorded and not finished. */
  readonly forget: (journey: string) => Promise<void>;
  /** The same for every recording but the one that is under way. */
  readonly sweep: (journey: string | null) => Promise<void>;
  /** Puts an audit on the shelf in place of the recording it was made from. Only the newest ten stay. */
  readonly bind: (book: Book, journey: string | null) => Promise<void>;
  /** The newest first. */
  readonly covers: () => Promise<Cover[]>;
  readonly pack: (book: string) => Promise<PackData | null>;
  readonly shotsOf: (book: string) => Promise<Shot[]>;
  readonly remove: (books: readonly string[]) => Promise<void>;
}

/** All keys that start with one id. An empty list sorts after every number and every word. */
const under = (id: string) => IDBKeyRange.bound([id], [id, []]);

const parseAll = <T>(schema: Schema<T>, values: readonly unknown[]): T[] => values.map((value) => schema.parse(value));
const shape = { webp: text(4_000_000) };

const recordingPart = ({
  read,
  write,
}: Tables): Pick<Shelf, 'keepStep' | 'keepShot' | 'steps' | 'shots' | 'forget' | 'sweep'> => ({
  keepStep: (journey, seq, seen) => write(['steps'], (table) => table('steps').put(seen, [journey, seq])),
  keepShot: async (journey, seq, shot, webp) => {
    const seen = observation.parse(await read('steps', (table) => table.get([journey, seq])));
    await write(['steps', 'shots'], (table) => {
      table('steps').put({ ...seen, shot: shotRef.parse(shot) }, [journey, seq]);
      table('shots').put({ id: shot.id, webp: shape.webp.parse(webp) }, [journey, shot.id]);
    });
  },
  steps: async (journey) => parseAll(observation, await read('steps', (table) => table.getAll(under(journey)))),
  shots: (journey) => read('shots', (table) => table.getAll(under(journey))),
  forget: (journey) =>
    write(['steps', 'shots'], (table) => {
      table('steps').delete(under(journey));
      table('shots').delete(under(journey));
    }),
  sweep: async (journey) => {
    const keys = await read('steps', (table) => table.getAllKeys());
    const others = new Set(keys.map((key) => (Array.isArray(key) ? String(key[0]) : '')));
    await write(['steps', 'shots'], (table) => {
      for (const other of others) {
        if (other === journey) continue;
        table('steps').delete(under(other));
        table('shots').delete(under(other));
      }
    });
  },
});

const bookPart = ({ read, write }: Tables): Pick<Shelf, 'bind' | 'covers' | 'pack' | 'shotsOf' | 'remove'> => {
  const covers = async () =>
    parseAll(cover, await read('covers', (table) => table.getAll())).toSorted((left, right) =>
      right.at.localeCompare(left.at),
    );
  const takeAway = (table: (name: 'covers' | 'packs' | 'pictures') => IDBObjectStore, id: string) => {
    table('covers').delete(id);
    table('packs').delete(id);
    table('pictures').delete(under(id));
  };
  return {
    covers,
    pack: async (book) => {
      const found: unknown = await read('packs', (table) => table.get(book));
      return found === undefined ? null : packData.parse(found);
    },
    shotsOf: (book) => read('pictures', (table) => table.getAll(under(book))),
    bind: async (book, journey) => {
      const others = (await covers()).filter(({ id }) => id !== book.cover.id);
      await write(['steps', 'shots', 'covers', 'packs', 'pictures'], (table) => {
        const { id } = book.cover;
        for (const old of others.slice(MOST_BOOKS - 1)) takeAway(table, old.id);
        table('pictures').delete(under(id));
        table('covers').put(cover.parse(book.cover), id);
        table('packs').put({ ...book.pack, shots: [] }, id);
        // By place and not by name: the pack was sealed with its pictures in this order.
        for (const [place, shot] of book.pack.shots.entries()) table('pictures').put(shot, [id, place]);
        if (journey === null) return;
        table('steps').delete(under(journey));
        table('shots').delete(under(journey));
      });
    },
    remove: (books) =>
      write(['covers', 'packs', 'pictures'], (table) => {
        for (const id of books) takeAway(table, id);
      }),
  };
};

export const createShelf = (tables: Tables): Shelf => ({ ...recordingPart(tables), ...bookPart(tables) });

/** The pack as it was sealed, with its pictures. */
export const openBook = async (shelf: Pick<Shelf, 'pack' | 'shotsOf'>, id: string): Promise<PackData | null> => {
  const pack = await shelf.pack(id);
  return pack && packData.parse({ ...pack, shots: await shelf.shotsOf(id) });
};
