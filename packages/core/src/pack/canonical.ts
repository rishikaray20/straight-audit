// Canonical JSON as in RFC 8785, so the same data always gives the same bytes and the same hash.

const isLoneSurrogate = (text: string) => !text.isWellFormed();

const quote = (text: string) => {
  if (isLoneSurrogate(text)) throw new TypeError('text is not valid Unicode');
  return JSON.stringify(text);
};

const byCodeUnit = (left: string, right: string) => (left < right ? -1 : 1);

export const canonical = (value: unknown): string => {
  if (value === null || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return quote(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('a number must be finite');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value !== 'object') throw new TypeError(`cannot write ${typeof value}`);
  const entries = Object.entries(value).filter(([, item]) => item !== undefined);
  return `{${entries
    .sort(([left], [right]) => byCodeUnit(left, right))
    .map(([key, item]) => `${quote(key)}:${canonical(item)}`)
    .join(',')}}`;
};
