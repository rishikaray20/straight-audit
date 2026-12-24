// The browser's own database, with promises. A write is done when its transaction is, not before.

export const STORES = ['steps', 'shots', 'covers', 'packs', 'pictures'] as const;
export type StoreName = (typeof STORES)[number];

export interface Tables {
  readonly read: <T>(name: StoreName, ask: (table: IDBObjectStore) => IDBRequest<T>) => Promise<T>;
  /** Everything `change` does happens, or none of it. */
  readonly write: (
    names: readonly StoreName[],
    change: (table: (name: StoreName) => IDBObjectStore) => void,
  ) => Promise<void>;
}

const answered = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const settled = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    // A full disk is only noticed here, after each request has said that all is well.
    transaction.onabort = () => reject(transaction.error);
  });

const open = (factory: IDBFactory, name: string): Promise<IDBDatabase> => {
  const request = factory.open(name, 1);
  request.onupgradeneeded = () => {
    for (const store of STORES) request.result.createObjectStore(store);
  };
  return answered(request);
};

export const openTables = (factory: IDBFactory, name: string): Tables => {
  let opened: Promise<IDBDatabase> | undefined;
  const database = () => {
    opened ??= open(factory, name).then((ready) => {
      // Another page wants a newer version, or the browser closed it. The next call opens it again.
      const forget = () => {
        ready.close();
        opened = undefined;
      };
      ready.onversionchange = forget;
      ready.onclose = forget;
      return ready;
    });
    return opened;
  };
  return {
    read: async (store, ask) => answered(ask((await database()).transaction(store).objectStore(store))),
    write: async (stores, change) => {
      const transaction = (await database()).transaction([...stores], 'readwrite');
      const done = settled(transaction);
      try {
        change((store) => transaction.objectStore(store));
      } catch (error) {
        transaction.abort();
        await done.catch(() => undefined);
        throw error;
      }
      await done;
    },
  };
};

/** The browser's name for "no room left". */
export const isFull = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'QuotaExceededError' || /quota/i.test(error.message));
