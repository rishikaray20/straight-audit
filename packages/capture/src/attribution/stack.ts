// Reads a stack into the files it names, nearest first. A stack is text from the page: it is evidence,
// not proof, and it is limited and validated like everything else.
import type { ScriptRef } from '@straight-audit/core';
import { say } from '@straight-audit/core/copy';
import { cut } from '../page/text.ts';

/** An address followed by a line and a column, as every browser prints it. */
const ADDRESS =
  /((?:https?|file|blob|data|webpack|webpack-internal|chrome-extension|moz-extension):[^\s()]*?):\d+:\d+/g;
const LONGEST_STACK = 20_000;
const LONGEST_CHAIN = 12;

const LIBRARIES = new Set(
  'jquery react preact vue angular svelte alpine alpinejs lodash underscore polyfill polyfills zepto backbone ember mootools prototype htmx stimulus turbo swiper slick gsap axios moment dayjs bootstrap popper handlebars mustache knockout mithril lit inferno solid redux zone webpack runtime vendor vendors framework vdom'.split(
    ' ',
  ),
);
/** Words that may follow a library's name without making it somebody's own file. */
const QUALIFIER =
  /^(?:\d[\da-z]*|v\d+|[\da-f]{6,}|min|slim|dom|js|core|esm|umd|cjs|iife|global|module|legacy|bundle|bundled|chunk|all|full|lite|production|prod|development|dev|browser|client|runtime|compat|es\d*|ui|migrate|async|router|main)$/i;
/** Marked only when the whole name says so: "fee-helper.js" is somebody's fee, not a library. */
const HELPER = /^(?:helpers?|utils?|utilities|dom-?utils?|dom-?helpers?)$/i;
const LIBRARY_PATH = /\/(?:node_modules|vendors?|libs?|ajax\/libs|npm)\//i;

export const isLibrary = (url: string, name: string): boolean => {
  if (LIBRARY_PATH.test(url)) return true;
  const [first = '', ...rest] = name.replace(/\.[cm]?js$/i, '').split(/[.\-_~@+]+/);
  if (HELPER.test([first, ...rest].filter((word) => !QUALIFIER.test(word)).join('-'))) return true;
  return LIBRARIES.has(first.toLowerCase()) && rest.every((word) => QUALIFIER.test(word) || LIBRARIES.has(word));
};

/** Without the query and the fragment, which can carry tokens. */
export const addressOf = (href: string): string => {
  if (!URL.canParse(href)) return '';
  const { protocol, origin, pathname } = new URL(href);
  if (protocol === 'blob:') return `blob:${pathname}`;
  return origin === 'null' ? `${protocol}//${pathname}` : `${origin}${pathname}`;
};

const nameOf = (url: string, page: string): string => {
  if (url === page) return say('origin.inline', { path: new URL(url).pathname });
  if (/^(?:blob|data):/.test(url)) return say('origin.built');
  return url.split('/').findLast(Boolean) ?? url;
};

const toScript = (href: string, page: string): ScriptRef | null => {
  const url = addressOf(href);
  if (url === '') return null;
  const name = nameOf(url, page);
  return { url: cut(url, 600), name: cut(name, 120), library: url !== page && isLibrary(url, name) };
};

/** Files on the stack, each once. `own` is this tool's file; `page` is the address of the document. */
export const readStack = (stack: string, own = '', page = ''): ScriptRef[] => {
  const seen = new Map<string, ScriptRef>();
  for (const [, href = ''] of stack.slice(0, LONGEST_STACK).matchAll(ADDRESS)) {
    const script = toScript(href, page);
    if (script && script.url !== own && !seen.has(script.url)) seen.set(script.url, script);
    if (seen.size === LONGEST_CHAIN) break;
  }
  return [...seen.values()];
};
