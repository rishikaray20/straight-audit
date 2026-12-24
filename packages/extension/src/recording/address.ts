// Where an observation was made, on the browser's word.
import { readAddress } from '@straight-audit/capture';

const MASK = '\u2022\u2022\u2022';

/** A single-page shop can keep its route after the hash. Everything else after the path can carry tokens. */
export const pathIn = (address: string): string => {
  const { pathname, hash } = new URL(address);
  const route = /^#!?(\/[^?]*)/.exec(hash)?.[1];
  return route ? `${pathname}#${route}` : pathname;
};

/** Whether two paths are the same but for the parts that were covered because the shopper had typed them. */
const fits = (covered: string, path: string): boolean => {
  const isCut = covered.endsWith('\u2026');
  const [start = '', ...parts] = (isCut ? covered.slice(0, -1) : covered).split(MASK);
  const end = isCut ? '' : (parts.pop() ?? null);
  // Nothing is covered, so there is no part that may differ.
  if (end === null) return path === start;
  let at = path.startsWith(start) ? start.length : -1;
  for (const part of parts) {
    const next = at < 0 ? -1 : path.indexOf(part, at);
    at = next < 0 ? -1 : next + part.length;
  }
  return at >= 0 && path.length - end.length >= at && path.endsWith(end);
};

/**
 * The path as the page gave it, when it is the browser's path with private words covered. When it is not, the
 * worker cannot tell which words are private, so none of them is kept.
 */
export const agreedPath = (claimed: string, address: string): string => {
  const path = pathIn(address);
  // A page with something to cover reads its address first, as a person does.
  return fits(claimed, path) || fits(claimed, readAddress(path)) ? claimed : `/${MASK}`;
};

/** The site of an address that can be recorded, or nothing: a browser page, a file, the extension store. */
export const siteOf = (address: string | undefined): string | null => {
  if (address === undefined || !URL.canParse(address)) return null;
  const { protocol, origin, hostname, pathname } = new URL(address);
  const isStore =
    hostname === 'chromewebstore.google.com' ||
    (hostname === 'chrome.google.com' && pathname.startsWith('/webstore')) ||
    hostname === 'microsoftedge.microsoft.com';
  return /^https?:$/.test(protocol) && !isStore ? origin : null;
};
