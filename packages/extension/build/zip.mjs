// Writes a zip that is the same on every machine: names in order, one fixed time, and nothing compressed,
// because the same compressor gives other bytes on other processors.
import { crc32 } from 'node:zlib';

/** 1 January 1980, the first day a zip can name. */
const DAY = (1 << 5) | 1;
const VERSION = 20;
/** Names are UTF-8. */
const FLAGS = 0x0800;

const numbers = (parts) => {
  const bytes = Buffer.alloc(parts.reduce((sum, [size]) => sum + size, 0));
  let at = 0;
  for (const [size, value] of parts) {
    bytes.writeUIntLE(value, at, size);
    at += size;
  }
  return bytes;
};

/** What the two headers of a file have in common. */
const about = ({ name, data }) => [
  [2, VERSION],
  [2, FLAGS],
  [2, 0],
  [2, 0],
  [2, DAY],
  [4, crc32(data)],
  [4, data.length],
  [4, data.length],
  [2, Buffer.byteLength(name)],
  [2, 0],
];

const localPart = (file) =>
  Buffer.concat([numbers([[4, 0x04034b50], ...about(file)]), Buffer.from(file.name), file.data]);

const listed = (file, at) =>
  Buffer.concat([
    numbers([[4, 0x02014b50], [2, VERSION], ...about(file), [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]),
    Buffer.from(file.name),
  ]);

/** `files` is a list of `{ name, data }`, with names as they should be inside, such as `icons/16.png`. */
export const zip = (files) => {
  const sorted = files.toSorted((left, right) => (left.name < right.name ? -1 : 1));
  const locals = [];
  const list = [];
  let at = 0;
  for (const file of sorted) {
    const part = localPart(file);
    locals.push(part);
    list.push(listed(file, at));
    at += part.length;
  }
  const listing = Buffer.concat(list);
  const count = sorted.length;
  const end = numbers([
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, count],
    [2, count],
    [4, listing.length],
    [4, at],
    [2, 0],
  ]);
  return Buffer.concat([...locals, listing, end]);
};
