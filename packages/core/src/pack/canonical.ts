// Canonical JSON as in RFC 8785, so the same data always gives the same bytes and the same hash.

import { remember } from '../remember.ts';

const quote = (text: string) => {
  if (!text.isWellFormed()) throw new TypeError('text is not valid Unicode');
  return JSON.stringify(text);
};

/** The names of the fields are always the same few. */
const quoteName = remember(quote);

const writeNumber = (value: number) => {
  if (!Number.isFinite(value)) throw new TypeError('a number must be finite');
  return JSON.stringify(value);
};

const writeObject = (value: Readonly<Record<string, unknown>>): string => {
  let out = '';
  // Without a comparison of its own, `sort` goes by UTF-16 code units, which is the order the RFC asks for.
  for (const key of Object.keys(value).sort())
    if (value[key] !== undefined) out += `${out === '' ? '' : ','}${quoteName(key)}:${canonical(value[key])}`;
  return `{${out}}`;
};

export const canonical = (value: unknown): string => {
  if (typeof value === 'string') return quote(value);
  if (typeof value === 'number') return writeNumber(value);
  if (value === null || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value !== 'object') throw new TypeError(`cannot write ${typeof value}`);
  return writeObject(value as Readonly<Record<string, unknown>>);
};
