// A finished audit, kept as a closed book: a cover to list it by, the pack, and its pictures beside it so
// that listing ten books does not read thirty megabytes.
import { type Infer, integer, matching, object, type PackData, text } from '@straight-audit/core';

export const bookId = () => matching(/^j[\da-z-]{1,60}$/, 'a journey id');

export const cover = object({
  id: bookId(),
  site: text(200),
  /** When the newest journey in it was recorded. */
  at: text(30),
  found: integer(),
  loose: integer(),
  bytes: integer(),
});
export type Cover = Infer<typeof cover>;

export interface Book {
  readonly cover: Cover;
  readonly pack: PackData;
}

export const MOST_BOOKS = 10;

/** What a pack takes up, near enough to say it in a sentence: nearly all of it is plain letters. */
export const sizeOf = (pack: PackData): number =>
  JSON.stringify({ ...pack, shots: [] }).length + pack.shots.reduce((sum, { webp }) => sum + webp.length, 0);
