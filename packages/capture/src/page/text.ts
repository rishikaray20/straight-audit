// Text from a page is hostile. Everything that leaves this package passes through here.

// Direction marks can make a label read backwards. The joiners U+200C and U+200D stay: Hindi needs them.
const BLANK = /[\s\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]+/g;
/** Most text is tidy already, and looking is much cheaper than replacing every space by itself. */
const UNTIDY = /^\s|\s$|\s\s|[^\S ]|[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f]/;

export const clean = (text: string): string => (UNTIDY.test(text) ? text.replace(BLANK, ' ').trim() : text);

/** Cuts to the contract's limit. Half of a surrogate pair cannot be hashed, so it is replaced. */
export const cut = (text: string, max: number): string =>
  (text.length > max ? `${text.slice(0, max - 1)}\u2026` : text).toWellFormed();

const FAR = 10_000_000;

/** A whole number the contract accepts, whatever the page says its size is. */
export const whole = (value: number): number =>
  Number.isFinite(value) ? Math.max(-FAR, Math.min(FAR, Math.round(value))) + 0 : 0;
