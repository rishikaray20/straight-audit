// Small validators. The TypeScript types are derived from them, so a type and its check cannot drift.
// Everything read from storage, a message, a file or a page passes through one of these.

export class ContractError extends Error {
  readonly path: string;
  constructor(path: string, expected: string) {
    super(`${path || 'value'}: expected ${expected}`);
    this.name = 'ContractError';
    this.path = path;
  }
}

export interface Schema<T> {
  readonly parse: (value: unknown, path?: string) => T;
  readonly optional?: true;
}
export type Infer<S> = S extends Schema<infer T> ? T : never;

type Shape = Record<string, Schema<unknown>>;
type OptionalKeys<S extends Shape> = { [K in keyof S]: S[K] extends { optional: true } ? K : never }[keyof S];
type InferShape<S extends Shape> = { [K in Exclude<keyof S, OptionalKeys<S>>]: Infer<S[K]> } & {
  [K in OptionalKeys<S>]?: Infer<S[K]>;
};
type Flat<T> = { [K in keyof T]: T[K] };

const make = <T>(expected: string, test: (value: unknown) => boolean): Schema<T> => ({
  parse(value, path = '') {
    if (!test(value)) throw new ContractError(path, expected);
    return value as T;
  },
});

export const TEXT_LIMIT = 600;
export const LIST_LIMIT = 400;

export const text = (max = TEXT_LIMIT) =>
  make<string>(`text of at most ${max} characters`, (value) => typeof value === 'string' && value.length <= max);
export const matching = (pattern: RegExp, name: string) =>
  make<string>(name, (value) => typeof value === 'string' && pattern.test(value));
export const bool = () => make<boolean>('true or false', (value) => typeof value === 'boolean');
export const integer = <T extends number = number>(name = 'a safe integer') =>
  make<T>(name, (value) => Number.isSafeInteger(value) && !Object.is(value, -0));
export const decimal = () =>
  make<number>('a finite number', (value) => Number.isFinite(value) && !Object.is(value, -0));
export const oneOf = <const T extends readonly string[]>(...options: T) =>
  make<T[number]>(`one of ${options.join(', ')}`, (value) => options.includes(value as string));
export const exactly = <const T extends string | number | null>(wanted: T) =>
  make<T>(String(wanted), (value) => value === wanted);

export const optional = <T>(inner: Schema<T>): Schema<T> & { optional: true } => ({
  parse: inner.parse,
  optional: true,
});

export const nullable = <T>(inner: Schema<T>): Schema<T | null> => ({
  parse: (value, path) => (value === null ? null : inner.parse(value, path)),
});

export const list = <T>(inner: Schema<T>, max = LIST_LIMIT): Schema<T[]> => ({
  parse(value, path = '') {
    if (!Array.isArray(value) || value.length > max) throw new ContractError(path, `a list of at most ${max}`);
    return value.map((item, index) => inner.parse(item, `${path}[${index}]`));
  },
});

export const record = <T>(inner: Schema<T>, max = LIST_LIMIT): Schema<Record<string, T>> => ({
  parse(value, path = '') {
    if (!isPlain(value) || Object.keys(value).length > max) throw new ContractError(path, 'an object');
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inner.parse(item, `${path}.${key}`)]));
  },
});

const isPlain = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const object = <S extends Shape>(shape: S): Schema<Flat<InferShape<S>>> => ({
  parse(value, path = '') {
    if (!isPlain(value)) throw new ContractError(path, 'an object');
    const unknownKey = Object.keys(value).find((key) => !Object.hasOwn(shape, key));
    if (unknownKey !== undefined) throw new ContractError(`${path}.${unknownKey}`, 'no such field');
    const out: Record<string, unknown> = {};
    for (const [key, schema] of Object.entries(shape)) {
      if (value[key] === undefined && schema.optional) continue;
      out[key] = schema.parse(value[key], path ? `${path}.${key}` : key);
    }
    return out as Flat<InferShape<S>>;
  },
});

/** Picks the schema named by a tag field, as in `{ from: 'script' }`. */
export const tagged = <K extends string, M extends Record<string, Schema<unknown>>>(
  tag: K,
  options: M,
): Schema<Infer<M[keyof M]>> => ({
  parse(value, path = '') {
    const name = isPlain(value) ? value[tag] : undefined;
    const schema = typeof name === 'string' && Object.hasOwn(options, name) ? options[name] : undefined;
    if (!schema) throw new ContractError(`${path}.${tag}`, `one of ${Object.keys(options).join(', ')}`);
    return schema.parse(value, path) as Infer<M[keyof M]>;
  },
});
