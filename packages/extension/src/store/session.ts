// The browser's memory for this session. It is never written to disk, and it is empty after the browser
// closes. Only the extension's own pages can read it.
import type { Schema } from '@straight-audit/core';
import { hidden, outcome, pressed, recording, views } from '../recording/state.ts';

/** The part of the browser's storage that is used here. */
export interface Area {
  readonly get: (key: string) => Promise<Record<string, unknown>>;
  readonly set: (values: Record<string, unknown>) => Promise<void>;
  readonly remove: (keys: string[]) => Promise<void>;
}

const SHAPES = { recording, views, hidden, outcome, pressed } as const;
type Name = keyof typeof SHAPES;
type Value<K extends Name> = ReturnType<(typeof SHAPES)[K]['parse']>;
export type Kept = { readonly [K in Name]?: Value<K> };

export interface Session {
  readonly read: <K extends Name>(name: K) => Promise<Value<K> | null>;
  readonly write: (values: Kept) => Promise<void>;
  readonly clear: (names: readonly Name[]) => Promise<void>;
}

export const createSession = (area: Area): Session => ({
  async read(name) {
    const { [name]: value } = await area.get(name);
    if (value === undefined) return null;
    return (SHAPES[name] as Schema<Value<typeof name>>).parse(value);
  },
  write: (values) => area.set({ ...values }),
  clear: (names) => area.remove([...names]),
});
