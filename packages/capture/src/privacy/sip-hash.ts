// SipHash-2-4, a short hash that needs a key to be repeated. The browser's own hashes answer later, and a
// word has to be judged while the page is being read. A 64-bit number is kept as two halves, low then high,
// because the language's own large numbers are many times slower.

/** 32 hex digits. */
export type Key = string;

const read = (halves: Uint32Array, at: number): number => halves[at] ?? 0;

const add = (state: Uint32Array, to: number, from: number): void => {
  const low = read(state, to) + read(state, from);
  state[to + 1] = read(state, to + 1) + read(state, from + 1) + (low > 0xffffffff ? 1 : 0);
  state[to] = low;
};
const mix = (state: Uint32Array, to: number, from: number): void => {
  state[to] = read(state, to) ^ read(state, from);
  state[to + 1] = read(state, to + 1) ^ read(state, from + 1);
};
const turn = (state: Uint32Array, at: number, by: number): void => {
  const low = read(state, at);
  const high = read(state, at + 1);
  state[at] = (low << by) | (high >>> (32 - by));
  state[at + 1] = (high << by) | (low >>> (32 - by));
};
const swap = (state: Uint32Array, at: number): void => {
  const low = read(state, at);
  state[at] = read(state, at + 1);
  state[at + 1] = low;
};

/** The four numbers of the state stand at 0, 2, 4 and 6. */
const rounds = (state: Uint32Array, times: number): void => {
  for (let time = 0; time < times; time += 1) {
    add(state, 0, 2);
    turn(state, 2, 13);
    mix(state, 2, 0);
    swap(state, 0);
    add(state, 4, 6);
    turn(state, 6, 16);
    mix(state, 6, 4);
    add(state, 0, 6);
    turn(state, 6, 21);
    mix(state, 6, 0);
    add(state, 4, 2);
    turn(state, 2, 17);
    mix(state, 2, 4);
    swap(state, 4);
  }
};

const START = [0x70736575, 0x736f6d65, 0x6e646f6d, 0x646f7261, 0x6e657261, 0x6c796765, 0x79746573, 0x74656462];

const startWith = (key: Key): Uint32Array => {
  const bytes = Uint8Array.from(key.padEnd(32, '0').match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
  const halves = new DataView(bytes.buffer);
  return Uint32Array.from(START, (half, at) => half ^ halves.getUint32((at % 4) * 4, true));
};

/** Up to four bytes as one number, the first the smallest. Past the end there are noughts. */
const halfAt = (bytes: Uint8Array, at: number): number =>
  (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16) | ((bytes[at + 3] ?? 0) << 24);

const inHex = (half: number): string => (half >>> 0).toString(16).padStart(8, '0');

/** Reads the key once, because every word of a page is hashed with it. */
export const sipHasher = (key: Key): ((bytes: Uint8Array) => string) => {
  const start = startWith(key);
  const state = new Uint32Array(8);
  const absorb = (low: number, high: number) => {
    state[6] = read(state, 6) ^ low;
    state[7] = read(state, 7) ^ high;
    rounds(state, 2);
    state[0] = read(state, 0) ^ low;
    state[1] = read(state, 1) ^ high;
  };
  const half = (at: number) => read(state, at) ^ read(state, at + 2) ^ read(state, at + 4) ^ read(state, at + 6);
  return (bytes) => {
    state.set(start);
    const { length } = bytes;
    const whole = length - (length % 8);
    for (let at = 0; at < whole; at += 8) absorb(halfAt(bytes, at), halfAt(bytes, at + 4));
    // The last block ends with the length, so that noughts at the end of a word are not lost.
    absorb(halfAt(bytes, whole), halfAt(bytes, whole + 4) | (length << 24));
    state[4] = read(state, 4) ^ 0xff;
    rounds(state, 4);
    return inHex(half(1)) + inHex(half(0));
  };
};
