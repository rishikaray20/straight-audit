// A small stand-in for the browser's database: tables in memory, keys that are texts, numbers or lists of
// them, and a transaction that keeps all of its changes or none.

type Key = string | number | readonly Key[];
type Table = Map<string, { readonly key: Key; readonly value: unknown }>;
interface Range {
  readonly lower: Key;
  readonly upper: Key;
}

const rankOf = (key: Key) => (typeof key === 'number' ? 0 : typeof key === 'string' ? 1 : 2);
const compare = (left: Key, right: Key): number => {
  if (rankOf(left) !== rankOf(right)) return rankOf(left) - rankOf(right);
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  if (typeof left === 'string' && typeof right === 'string') return left < right ? -1 : left > right ? 1 : 0;
  const [one, other] = [left as readonly Key[], right as readonly Key[]];
  for (const [index, part] of one.entries()) {
    const against = other[index];
    if (against === undefined) return 1;
    const order = compare(part, against);
    if (order !== 0) return order;
  }
  return one.length - other.length;
};

const isRange = (query: unknown): query is Range => typeof query === 'object' && query !== null && 'lower' in query;
const fits = (query: Key | Range | undefined) => (key: Key) => {
  if (query === undefined) return true;
  return isRange(query) ? compare(query.lower, key) <= 0 && compare(key, query.upper) <= 0 : compare(query, key) === 0;
};

export const FakeKeyRange = { bound: (lower: Key, upper: Key): Range => ({ lower, upper }) };

interface FakeRequest {
  result?: unknown;
  error?: unknown;
  onsuccess?: () => void;
  onerror?: () => void;
  onupgradeneeded?: () => void;
}
const answer = (work: () => unknown): FakeRequest => {
  const request: FakeRequest = {};
  queueMicrotask(() => {
    try {
      request.result = work();
      request.onsuccess?.();
    } catch (error) {
      request.error = error;
      request.onerror?.();
    }
  });
  return request;
};

export interface FakeDatabase {
  readonly factory: IDBFactory;
  readonly tables: Map<string, Table>;
  /** The next change fails for want of room. */
  fill: () => void;
  empty: () => void;
}

const full = () => Object.assign(new Error('No room.'), { name: 'QuotaExceededError' });

export const createFakeDatabase = (): FakeDatabase => {
  const tables = new Map<string, Table>();
  const state = { isFull: false };
  const tableOf = (name: string) => tables.get(name) ?? new Map();

  const storeIn = (working: Map<string, Table>) => (name: string) => {
    const table = working.get(name) ?? new Map();
    const matching = (query?: Key | Range) =>
      [...table.values()].filter(({ key }) => fits(query)(key)).toSorted((left, right) => compare(left.key, right.key));
    return {
      get: (key: Key) => answer(() => structuredClone(matching(key)[0]?.value)),
      getAll: (query?: Key | Range) => answer(() => structuredClone(matching(query).map(({ value }) => value))),
      getAllKeys: (query?: Key | Range) => answer(() => matching(query).map(({ key }) => key)),
      put: (value: unknown, key: Key) => table.set(JSON.stringify(key), { key, value: structuredClone(value) }),
      delete: (query: Key | Range) => {
        for (const { key } of matching(query)) table.delete(JSON.stringify(key));
      },
    };
  };

  const transact = (names: string | string[], mode?: string) => {
    const list = [names].flat();
    const working = new Map(list.map((name) => [name, new Map(tableOf(name))]));
    const transaction: Record<string, unknown> & { oncomplete?: () => void; onabort?: () => void } = {
      objectStore: storeIn(working),
      abort: () => {
        transaction.isOver = true;
        queueMicrotask(() => transaction.onabort?.());
      },
    };
    if (mode !== 'readwrite') return transaction;
    queueMicrotask(() => {
      if (transaction.isOver) return;
      if (state.isFull) {
        transaction.error = full();
        transaction.onabort?.();
        return;
      }
      for (const [name, table] of working) tables.set(name, table);
      transaction.oncomplete?.();
    });
    return transaction;
  };

  const database = {
    createObjectStore: (name: string) => tables.set(name, new Map()),
    transaction: transact,
    close: () => undefined,
  };
  const open = () => {
    const request: FakeRequest = { result: database };
    queueMicrotask(() => {
      if (tables.size === 0) request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  };
  return {
    factory: { open } as unknown as IDBFactory,
    tables,
    fill: () => {
      state.isFull = true;
    },
    empty: () => {
      state.isFull = false;
    },
  };
};
