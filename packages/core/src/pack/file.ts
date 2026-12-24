// One file that opens anywhere and asks for nothing: the data, the program that draws it, and its styles.
import type { PackData } from '../contract/index.ts';
import { say } from '../copy/index.ts';
import { canonical } from './canonical.ts';

export interface PackFileParts {
  readonly data: PackData;
  readonly script: string;
  readonly style: string;
  /** Base64 SHA-256 of `script` and `style`, exactly as given. The browser refuses anything else. */
  readonly scriptHash: string;
  readonly styleHash: string;
  readonly title: string;
}

const HASH = /^[A-Za-z0-9+/]{43}=$/;

const policyOf = ({ scriptHash, styleHash }: PackFileParts) => {
  if (!HASH.test(scriptHash) || !HASH.test(styleHash)) throw new TypeError('a policy hash is base64 of 32 bytes');
  return [
    "default-src 'none'",
    `script-src 'sha256-${scriptHash}'`,
    `style-src 'sha256-${styleHash}'`,
    'img-src data:',
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
};

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const inMarkup = (text: string) => text.replace(/[&<>"']/g, (letter) => ENTITIES[letter] ?? '');

/**
 * Inside a script element only these can end it, open a comment or start markup. Two line separators are added
 * because older JavaScript reads them as the end of a line. They can only occur inside a JSON string, where
 * `\u003c` means the same letter, so the data does not change.
 */
const RISKY = /[<>&\u2028\u2029]/g;
const escaped = (json: string) =>
  json.replace(RISKY, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Takes the escapes in pairs, as JSON does. In `\\u003c` the first backslash escapes the second, so those are
 * six letters somebody wrote on a page, not an escape of ours.
 */
const ESCAPES = /\\(?:u(003c|003e|0026|2028|2029)|[\s\S])/g;
export const unescaped = (text: string): string =>
  text.replace(ESCAPES, (whole, code?: string) => (code ? String.fromCharCode(Number.parseInt(code, 16)) : whole));

/** Our own program and styles go in untouched, or their hashes would not match. They must not end early. */
const checkInline = (name: string, text: string, forbidden: RegExp) => {
  if (forbidden.test(text)) throw new TypeError(`the ${name} would end its own element`);
};
const ENDS_SCRIPT = /<\/script|<!--[\s\S]*<script/i;
const ENDS_STYLE = /<\/style/i;

const OPEN = '<script type="application/json" id="pack">';
const CLOSE = '</script>';

export const packFile = (parts: PackFileParts): string => {
  checkInline('script', parts.script, ENDS_SCRIPT);
  checkInline('style', parts.style, ENDS_STYLE);
  return [
    '<!doctype html>',
    '<html lang="en-IN">',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${policyOf(parts)}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${inMarkup(parts.title)}</title>`,
    `<style>${parts.style}</style>`,
    '</head>',
    '<body>',
    `<noscript>${inMarkup(say('pack.noscript'))}</noscript>`,
    '<div id="root"></div>',
    `${OPEN}${escaped(canonical(parts.data))}${CLOSE}`,
    `<script>${parts.script}</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
};

/** The canonical text inside a pack file. Empty when there is none, which `verifyPack` calls unreadable. */
export const readPackFile = (html: string): string => {
  const start = html.indexOf(OPEN);
  const from = start + OPEN.length;
  const end = html.indexOf(CLOSE, from);
  return start < 0 || end < 0 ? '' : unescaped(html.slice(from, end));
};
