// The made-up shopper in the merchant's config. Its details are typed into the shop, and nothing else of the
// runner may repeat them.
import type { AuditConfig, GuestField } from '@straight-audit/core';

export type Guest = AuditConfig['guest'];

/** A line break in a field of one line is the Enter key, which sends the form. */
export const typedFor = (guest: Guest, field: GuestField): string => guest[field].replace(/\s+/g, ' ').trim();

const HIDDEN = '\u2022\u2022\u2022';
const SHORTEST = 3;

const formsOf = (value: string): string[] => [
  value,
  encodeURIComponent(value),
  value.replaceAll(' ', '+'),
  value.replaceAll(' ', '-'),
  ...value.split(/[\s,]+/),
];

/** An address can repeat what was typed, and an inline script is named after the address of its page. */
export const hideTyped = (text: string, typed: Iterable<string>): string =>
  [...typed]
    .flatMap(formsOf)
    .filter((form) => form.length >= SHORTEST)
    .sort((left, right) => right.length - left.length)
    .reduce((kept, form) => {
      const at = kept.toLowerCase().indexOf(form.toLowerCase());
      return at < 0 ? kept : hideTyped(kept.slice(0, at) + HIDDEN + kept.slice(at + form.length), [form]);
    }, text);
